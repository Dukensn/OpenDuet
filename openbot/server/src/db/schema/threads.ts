import {
  index,
  pgTable,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { users } from "./core";
import { jsonb } from "./json";

/**
 * Conversation threads, held in our own Postgres instead of CopilotKit Intelligence.
 *
 * One row per thread. `messages` is the snapshot taken at the end of the latest run: it is what a
 * headless turn seeds its history from and what the browser reads when it reopens a conversation.
 * The full event log lives in `chat_thread_runs`, one row per run, and is what `connect` replays.
 */
export const chatThreads = pgTable(
  "chat_threads",
  {
    id: text("id").primaryKey(),
    ownerUserId: text("owner_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    agentId: text("agent_id").notNull(),
    name: text("name"),
    messages: jsonb("messages").$type<unknown[]>().notNull().default([]),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("chat_threads_owner_idx").on(
      table.ownerUserId,
      table.agentId,
      table.updatedAt,
    ),
  ],
);

/** One finished run of a thread: its compacted AG-UI events, in order. */
export const chatThreadRuns = pgTable(
  "chat_thread_runs",
  {
    runId: text("run_id").primaryKey(),
    threadId: text("thread_id")
      .notNull()
      .references(() => chatThreads.id, { onDelete: "cascade" }),
    agentId: text("agent_id").notNull(),
    parentRunId: text("parent_run_id"),
    events: jsonb("events").$type<unknown[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("chat_thread_runs_thread_idx").on(table.threadId, table.createdAt),
  ],
);

/**
 * Who is running a thread right now, and until when.
 *
 * Replaces the platform's thread lock. A row is a held lock while `expires_at` is in the future; an
 * expired row is free to take over, which is how a crashed run stops blocking its thread.
 */
export const chatThreadLocks = pgTable("chat_thread_locks", {
  threadId: text("thread_id").primaryKey(),
  runId: text("run_id").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
