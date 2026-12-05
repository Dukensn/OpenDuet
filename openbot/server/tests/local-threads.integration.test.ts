import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { randomUUID } from "node:crypto";
import {
  AbstractAgent,
  type BaseEvent,
  EventType,
  type RunAgentInput,
} from "@ag-ui/client";
import { inArray } from "drizzle-orm";
import { lastValueFrom, Observable, toArray } from "rxjs";
import { createDatabase } from "../src/db/client";
import { users } from "../src/db/schema/core";
import { createLocalIntelligence } from "../src/threads/local-intelligence";
import { createThreadRoutes } from "../src/threads/routes";
import { PostgresAgentRunner } from "../src/threads/runner";
import { createThreadStore } from "../src/threads/store";
import { TEST_POOL, testDatabaseUrl } from "./support/database";

const database = createDatabase(testDatabaseUrl(), TEST_POOL);
const prefix = `threads-${randomUUID()}`;
const owner = `${prefix}-owner`;
const stranger = `${prefix}-stranger`;
const store = createThreadStore(database);
const intelligence = createLocalIntelligence(store);

beforeAll(async () => {
  await database.insert(users).values([
    { id: owner, email: `${owner}@example.test` },
    { id: stranger, email: `${stranger}@example.test` },
  ]);
});
afterAll(async () => {
  await database.delete(users).where(inArray(users.id, [owner, stranger]));
  await database.$client.close();
});

/** An agent that answers every turn with one fixed sentence. */
class EchoAgent extends AbstractAgent {
  constructor(private readonly reply: string) {
    super({ agentId: "amend3" });
  }
  run(input: RunAgentInput): Observable<BaseEvent> {
    return new Observable<BaseEvent>((subscriber) => {
      const messageId = randomUUID();
      subscriber.next({
        type: EventType.RUN_STARTED,
        threadId: input.threadId,
        runId: input.runId,
      } as BaseEvent);
      subscriber.next({
        type: EventType.TEXT_MESSAGE_START,
        messageId,
        role: "assistant",
      } as BaseEvent);
      subscriber.next({
        type: EventType.TEXT_MESSAGE_CONTENT,
        messageId,
        delta: this.reply,
      } as BaseEvent);
      subscriber.next({
        type: EventType.TEXT_MESSAGE_END,
        messageId,
      } as BaseEvent);
      subscriber.next({
        type: EventType.RUN_FINISHED,
        threadId: input.threadId,
        runId: input.runId,
      } as BaseEvent);
      subscriber.complete();
    });
  }
  clone() {
    return new EchoAgent(this.reply) as this;
  }
}

async function turn(
  runner: PostgresAgentRunner,
  threadId: string,
  text: string,
  reply: string,
) {
  const agent = new EchoAgent(reply);
  const history = (await store.rawMessages(threadId)) as never[];
  const user = { id: randomUUID(), role: "user" as const, content: text };
  agent.threadId = threadId;
  agent.setMessages([...history, user]);
  const input = {
    threadId,
    runId: randomUUID(),
    messages: agent.messages,
    state: {},
    tools: [],
    context: [],
    forwardedProps: {},
  } as RunAgentInput;
  return lastValueFrom(runner.run({ threadId, agent, input }).pipe(toArray()));
}

test("a thread is created once and belongs to its creator", async () => {
  const threadId = `${prefix}-a`;
  await intelligence.getOrCreateThread({
    threadId,
    userId: owner,
    agentId: "amend3",
  });
  await intelligence.getOrCreateThread({
    threadId,
    userId: owner,
    agentId: "amend3",
  });
  const thread = await intelligence.getThread({ threadId, userId: owner });
  expect(thread.createdById).toBe(owner);

  await expect(
    intelligence.getThread({ threadId, userId: stranger }),
  ).rejects.toMatchObject({ status: 404 });
  await expect(
    intelligence.getOrCreateThread({
      threadId,
      userId: stranger,
      agentId: "amend3",
    }),
  ).rejects.toMatchObject({ status: 404 });
});

test("a missing thread reads as a 404, the shape every caller checks", async () => {
  await expect(
    intelligence.getThreadMessages({
      threadId: `${prefix}-none`,
      userId: owner,
    }),
  ).rejects.toMatchObject({ status: 404 });
});

test("runs are kept, survive a new runner, and replay on connect", async () => {
  const threadId = `${prefix}-b`;
  await intelligence.getOrCreateThread({
    threadId,
    userId: owner,
    agentId: "amend3",
  });

  const first = new PostgresAgentRunner(store);
  const events = await turn(
    first,
    threadId,
    "Une idée de vidéo ?",
    "Les 5 erreurs du débutant.",
  );
  expect(events.map((event) => event.type)).toContain(
    EventType.TEXT_MESSAGE_CONTENT,
  );
  await turn(first, threadId, "Et un titre ?", "« J'ai fait ces 5 erreurs »");

  const { messages } = await intelligence.getThreadMessages({
    threadId,
    userId: owner,
  });
  expect(messages.map((message) => message.role)).toEqual([
    "user",
    "assistant",
    "user",
    "assistant",
  ]);
  expect(messages[3]?.content).toBe("« J'ai fait ces 5 erreurs »");

  // As after a restart: a fresh runner with nothing in memory.
  const second = new PostgresAgentRunner(store);
  const replay = await lastValueFrom(
    second.connect({ threadId }).pipe(toArray()),
  );
  const texts = replay
    .filter((event) => event.type === EventType.TEXT_MESSAGE_CONTENT)
    .map((event) => (event as { delta?: string }).delta);
  expect(texts).toEqual([
    "Les 5 erreurs du débutant.",
    "« J'ai fait ces 5 erreurs »",
  ]);
  // Each user message is stored once, not once per later run that carried it as history.
  const userMessages = replay
    .filter((event) => event.type === EventType.RUN_STARTED)
    .flatMap(
      (event) =>
        (event as { input?: { messages?: { role: string }[] } }).input
          ?.messages ?? [],
    )
    .filter((message) => message.role === "user");
  expect(userMessages).toHaveLength(2);
});

test("only one live run holds a thread's lock at a time", async () => {
  const threadId = `${prefix}-lock`;
  const lock = { threadId, userId: owner, agentId: "amend3", ttlSeconds: 60 };
  await intelligence.ɵacquireThreadLock({ ...lock, runId: "run-1" });
  await expect(
    intelligence.ɵacquireThreadLock({ ...lock, runId: "run-2" }),
  ).rejects.toMatchObject({ status: 409 });
  await intelligence.ɵrenewThreadLock({
    threadId,
    runId: "run-1",
    ttlSeconds: 60,
  });
  await intelligence.ɵcleanupThreadLock({ threadId, runId: "run-1" });
  await intelligence.ɵacquireThreadLock({ ...lock, runId: "run-2" });
  await intelligence.ɵcleanupThreadLock({ threadId, runId: "run-2" });
});

test("an expired lock is taken over rather than blocking forever", async () => {
  const threadId = `${prefix}-expired`;
  const lock = { threadId, userId: owner, agentId: "amend3" };
  await intelligence.ɵacquireThreadLock({
    ...lock,
    runId: "crashed",
    ttlSeconds: -1,
  });
  await intelligence.ɵacquireThreadLock({
    ...lock,
    runId: "next",
    ttlSeconds: 60,
  });
  await intelligence.ɵcleanupThreadLock({ threadId, runId: "next" });
});

test("threads are listed for their owner only", async () => {
  const mine = await intelligence.listThreads({
    userId: owner,
    agentId: "amend3",
  });
  expect(mine.threads.length).toBeGreaterThanOrEqual(2);
  const theirs = await intelligence.listThreads({
    userId: stranger,
    agentId: "amend3",
  });
  expect(theirs.threads).toHaveLength(0);
});

describe("the ownership guard in front of the runtime", () => {
  const base = "/api/copilotkit";
  const app = (() => {
    const guarded = createThreadRoutes({
      basePath: base,
      store,
      identifyUser: async (request) => {
        const id = request.headers.get("x-user");
        return id ? { id } : null;
      },
    });
    // Stands in for the CopilotKit handler: reached only when the guard lets a call through.
    guarded.post(`${base}/agent/:agentId/*`, (c) => c.json({ reached: true }));
    return guarded;
  })();
  const call = (user: string, verb: string, threadId: string) =>
    app.request(`${base}/agent/amend3/${verb}`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-user": user },
      body: JSON.stringify({ threadId, runId: randomUUID(), messages: [] }),
    });

  test("the first run claims the thread, and only its owner gets through after", async () => {
    const threadId = `${prefix}-guard`;
    expect((await call(owner, "run", threadId)).status).toBe(200);
    expect(await store.ownerOf(threadId)).toBe(owner);
    expect((await call(owner, "connect", threadId)).status).toBe(200);
    expect((await call(stranger, "run", threadId)).status).toBe(404);
    expect((await call(stranger, "connect", threadId)).status).toBe(404);
    const stop = await app.request(
      `${base}/agent/amend3/stop/${encodeURIComponent(threadId)}`,
      { method: "POST", headers: { "x-user": stranger } },
    );
    expect(stop.status).toBe(404);
  });

  test("nobody signed in is turned away", async () => {
    const response = await app.request(`${base}/agent/amend3/run`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ threadId: `${prefix}-anon` }),
    });
    expect(response.status).toBe(401);
  });

  test("history is read for its owner, and is empty for anyone else", async () => {
    const threadId = `${prefix}-b`;
    const mine = await app.request(`${base}/threads/${threadId}/messages`, {
      headers: { "x-user": owner },
    });
    expect(
      ((await mine.json()) as { messages: unknown[] }).messages,
    ).toHaveLength(4);
    const theirs = await app.request(`${base}/threads/${threadId}/messages`, {
      headers: { "x-user": stranger },
    });
    expect(
      ((await theirs.json()) as { messages: unknown[] }).messages,
    ).toHaveLength(0);
  });
});
