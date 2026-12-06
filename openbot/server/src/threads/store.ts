import { and, asc, desc, eq, isNull, lt, or, sql } from "drizzle-orm";
import type { Database } from "../db/client";
import {
  chatThreadLocks,
  chatThreadRuns,
  chatThreads,
} from "../db/schema/threads";

/**
 * Our own home for conversation threads, replacing CopilotKit Intelligence.
 *
 * It answers the same handful of questions the server used to ask the platform — does this thread
 * exist, create it if not, what was said in it, who is running it — with the same shapes, so the
 * code that asked them does not change. Errors that mean "no such thread" carry `status: 404`, the
 * shape every caller already checks for.
 */

/** A message as AG-UI stores it. Kept loose: the agent owns its shape, this file only carries it. */
export type StoredMessage = { id: string; role: string } & Record<
  string,
  unknown
>;

export type ThreadRecord = {
  id: string;
  name: string | null;
  agentId: string;
  organizationId: string;
  createdById: string;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
};

export class ThreadNotFoundError extends Error {
  readonly status = 404;
  constructor(threadId: string) {
    super(`No such thread: ${threadId}`);
    this.name = "ThreadNotFoundError";
  }
}

export class ThreadLockConflictError extends Error {
  readonly status = 409;
  constructor(threadId: string) {
    super(`The thread is already running: ${threadId}`);
    this.name = "ThreadLockConflictError";
  }
}

type Row = typeof chatThreads.$inferSelect;

function toRecord(row: Row): ThreadRecord {
  return {
    id: row.id,
    name: row.name,
    agentId: row.agentId,
    organizationId: "",
    createdById: row.ownerUserId,
    archived: row.archivedAt !== null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * AG-UI messages, in the platform's history shape.
 *
 * The platform flattened tool calls to `{ id, name, args }`; AG-UI nests them as
 * `{ id, type, function: { name, arguments } }`. Every reader in this codebase was written against
 * the flat shape (`run-turn.ts` re-nests it), so history is handed out flat, exactly as before.
 */
export function toHistoryMessage(message: StoredMessage) {
  const toolCalls = Array.isArray(message.toolCalls)
    ? (
        message.toolCalls as {
          id: string;
          function?: { name: string; arguments: string };
          name?: string;
          args?: string;
        }[]
      ).map((call) => ({
        id: call.id,
        name: call.function?.name ?? call.name ?? "",
        args: call.function?.arguments ?? call.args ?? "",
      }))
    : undefined;
  const { toolCalls: _nested, ...rest } = message;
  return {
    ...rest,
    ...(toolCalls && toolCalls.length > 0 ? { toolCalls } : {}),
  } as {
    id: string;
    role: string;
    content?: unknown;
    activityType?: string;
    toolCalls?: { id: string; name: string; args: string }[];
    toolCallId?: string;
  };
}

export function createThreadStore(database: Database) {
  async function find(threadId: string) {
    const [row] = await database
      .select()
      .from(chatThreads)
      .where(eq(chatThreads.id, threadId))
      .limit(1);
    return row;
  }

  /** The thread, only if it belongs to this person. Someone else's thread reads as missing. */
  async function owned(threadId: string, userId: string) {
    const row = await find(threadId);
    if (!row || row.ownerUserId !== userId)
      throw new ThreadNotFoundError(threadId);
    return row;
  }

  return {
    /** Who owns the thread, or `undefined` when nobody has created it yet. */
    async ownerOf(threadId: string): Promise<string | undefined> {
      return (await find(threadId))?.ownerUserId;
    },

    async getThread(params: { threadId: string; userId: string }) {
      return toRecord(await owned(params.threadId, params.userId));
    },

    /**
     * Idempotent, like the platform's. A thread somebody else already owns is refused rather than
     * shared: a guessed id must never put one person's run into another's conversation.
     */
    async getOrCreateThread(params: {
      threadId: string;
      userId: string;
      agentId: string;
    }) {
      await database
        .insert(chatThreads)
        .values({
          id: params.threadId,
          ownerUserId: params.userId,
          agentId: params.agentId,
        })
        .onConflictDoNothing();
      return { thread: toRecord(await owned(params.threadId, params.userId)) };
    },

    async getThreadMessages(params: { threadId: string; userId: string }) {
      const row = await owned(params.threadId, params.userId);
      return {
        messages: (row.messages as StoredMessage[]).map(toHistoryMessage),
      };
    },

    /** The raw AG-UI messages, for a runner that hands them straight back to an agent. */
    async rawMessages(threadId: string): Promise<StoredMessage[]> {
      return ((await find(threadId))?.messages ?? []) as StoredMessage[];
    },

    async listThreads(params: {
      userId: string;
      agentId?: string | null;
      includeArchived?: boolean;
      limit?: number;
    }) {
      const rows = await database
        .select()
        .from(chatThreads)
        .where(
          and(
            eq(chatThreads.ownerUserId, params.userId),
            params.agentId
              ? eq(chatThreads.agentId, params.agentId)
              : undefined,
            params.includeArchived ? undefined : isNull(chatThreads.archivedAt),
          ),
        )
        .orderBy(desc(chatThreads.updatedAt))
        .limit(Math.min(Math.max(params.limit ?? 50, 1), 200));
      return { threads: rows.map(toRecord), nextCursor: null };
    },

    async updateThread(params: {
      threadId: string;
      userId: string;
      name?: string | null;
      archived?: boolean;
    }) {
      await owned(params.threadId, params.userId);
      await database
        .update(chatThreads)
        .set({
          ...(params.name !== undefined ? { name: params.name } : {}),
          ...(params.archived !== undefined
            ? { archivedAt: params.archived ? new Date() : null }
            : {}),
          updatedAt: new Date(),
        })
        .where(eq(chatThreads.id, params.threadId));
      return toRecord(await owned(params.threadId, params.userId));
    },

    async deleteThread(params: { threadId: string; userId: string }) {
      await owned(params.threadId, params.userId);
      await database
        .delete(chatThreads)
        .where(eq(chatThreads.id, params.threadId));
    },

    /** Every event of every finished run, in order, for `connect` to replay. */
    async runEvents(threadId: string): Promise<unknown[]> {
      const runs = await database
        .select({ events: chatThreadRuns.events })
        .from(chatThreadRuns)
        .where(eq(chatThreadRuns.threadId, threadId))
        .orderBy(asc(chatThreadRuns.createdAt));
      return runs.flatMap((run) => run.events as unknown[]);
    },

    async lastRunId(threadId: string): Promise<string | null> {
      const [run] = await database
        .select({ runId: chatThreadRuns.runId })
        .from(chatThreadRuns)
        .where(eq(chatThreadRuns.threadId, threadId))
        .orderBy(desc(chatThreadRuns.createdAt))
        .limit(1);
      return run?.runId ?? null;
    },

    /**
     * A finished run: its events appended, the message snapshot replaced.
     *
     * The thread row is created when missing so a run on a thread nobody registered (a test, a
     * local tool) is still kept; its owner is then whoever the run says it was for.
     */
    async saveRun(run: {
      threadId: string;
      runId: string;
      agentId: string;
      ownerUserId?: string;
      parentRunId: string | null;
      events: unknown[];
      messages: StoredMessage[];
    }) {
      await database.transaction(async (tx) => {
        if (run.ownerUserId)
          await tx
            .insert(chatThreads)
            .values({
              id: run.threadId,
              ownerUserId: run.ownerUserId,
              agentId: run.agentId,
            })
            .onConflictDoNothing();
        const [thread] = await tx
          .select({ id: chatThreads.id })
          .from(chatThreads)
          .where(eq(chatThreads.id, run.threadId))
          .limit(1);
        if (!thread) return;
        await tx
          .insert(chatThreadRuns)
          .values({
            runId: run.runId,
            threadId: run.threadId,
            agentId: run.agentId,
            parentRunId: run.parentRunId,
            events: run.events,
          })
          .onConflictDoNothing();
        await tx
          .update(chatThreads)
          .set({
            ...(run.messages.length > 0 ? { messages: run.messages } : {}),
            updatedAt: new Date(),
          })
          .where(eq(chatThreads.id, run.threadId));
      });
    },

    /**
     * Take the thread's lock for this run, or refuse with a 409 when another live run holds it.
     *
     * One statement, so two replicas racing for the same thread cannot both win: the upsert only
     * overwrites a row whose lock has expired, or one this same run already holds.
     */
    async acquireLock(params: {
      threadId: string;
      runId: string;
      ttlSeconds: number;
    }) {
      const expiresAt = new Date(Date.now() + params.ttlSeconds * 1000);
      const taken = await database
        .insert(chatThreadLocks)
        .values({ threadId: params.threadId, runId: params.runId, expiresAt })
        .onConflictDoUpdate({
          target: chatThreadLocks.threadId,
          set: { runId: params.runId, expiresAt },
          setWhere: or(
            lt(chatThreadLocks.expiresAt, sql`now()`),
            eq(chatThreadLocks.runId, params.runId),
          ),
        })
        .returning({ runId: chatThreadLocks.runId });
      if (taken.length === 0)
        throw new ThreadLockConflictError(params.threadId);
      return { threadId: params.threadId, runId: params.runId };
    },

    async renewLock(params: {
      threadId: string;
      runId: string;
      ttlSeconds: number;
    }) {
      const renewed = await database
        .update(chatThreadLocks)
        .set({ expiresAt: new Date(Date.now() + params.ttlSeconds * 1000) })
        .where(
          and(
            eq(chatThreadLocks.threadId, params.threadId),
            eq(chatThreadLocks.runId, params.runId),
          ),
        )
        .returning({ runId: chatThreadLocks.runId });
      if (renewed.length === 0)
        throw new ThreadLockConflictError(params.threadId);
    },

    async releaseLock(params: { threadId: string; runId: string }) {
      await database
        .delete(chatThreadLocks)
        .where(
          and(
            eq(chatThreadLocks.threadId, params.threadId),
            eq(chatThreadLocks.runId, params.runId),
          ),
        );
    },
  };
}

export type ThreadStore = ReturnType<typeof createThreadStore>;
