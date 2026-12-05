import type { ThreadStore } from "./store";

/**
 * The thread store, dressed as the slice of `CopilotKitIntelligence` this server calls.
 *
 * Headless turns, approvals, task reports and hops were all written against the platform client.
 * They only ever used these six methods, so handing them this object instead switches every one of
 * them to our own Postgres without touching their code. The `ɵ` names are the platform's; keeping
 * them is what lets this drop in where the client was.
 */
export function createLocalIntelligence(store: ThreadStore) {
  return {
    getOrCreateThread: (params: {
      threadId: string;
      userId: string;
      agentId: string;
      learningContainerId?: string;
    }) => store.getOrCreateThread(params),
    getThread: (params: { threadId: string; userId: string }) =>
      store.getThread(params),
    getThreadMessages: (params: { threadId: string; userId: string }) =>
      store.getThreadMessages(params),
    listThreads: (params: {
      userId: string;
      agentId?: string;
      includeArchived?: boolean;
      limit?: number;
    }) => store.listThreads(params),
    ɵacquireThreadLock: (params: {
      threadId: string;
      runId: string;
      userId: string;
      agentId: string;
      ttlSeconds?: number;
    }) =>
      store.acquireLock({
        threadId: params.threadId,
        runId: params.runId,
        ttlSeconds: params.ttlSeconds ?? 120,
      }),
    ɵrenewThreadLock: (params: {
      threadId: string;
      runId: string;
      ttlSeconds: number;
    }) => store.renewLock(params),
    ɵcleanupThreadLock: (params: { threadId: string; runId: string }) =>
      store.releaseLock(params),
  };
}

export type LocalIntelligence = ReturnType<typeof createLocalIntelligence>;
