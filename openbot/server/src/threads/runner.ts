import { type BaseEvent, compactEvents, EventType } from "@ag-ui/client";
import { finalizeRunEvents } from "@copilotkit/shared";
import {
  AgentRunner,
  type AgentRunnerConnectRequest,
  type AgentRunnerIsRunningRequest,
  type AgentRunnerRunRequest,
  type AgentRunnerStopRequest,
} from "@copilotkit/runtime/v2";
import { Observable, ReplaySubject } from "rxjs";
import type { StoredMessage, ThreadStore } from "./store";

/**
 * The runner that keeps conversations in our own Postgres.
 *
 * It does what CopilotKit's `InMemoryAgentRunner` does — run the agent, stream its events to whoever
 * is watching, let a late watcher catch up — and then writes each finished run to the database
 * instead of a process-wide map. Reopening a conversation, after a restart or on another device,
 * replays what is stored.
 *
 * Live runs are tracked in this process only. That is enough for one server (the VPS this product
 * starts on); a second replica would need the thread lock in `store.ts` in front of every run, which
 * headless turns already take.
 */

type LiveRun = {
  runId: string;
  agent: AgentRunnerRunRequest["agent"];
  subject: ReplaySubject<BaseEvent>;
  running: boolean;
  stopRequested: boolean;
};

function messageIdOf(event: BaseEvent): string | undefined {
  const id = (event as { messageId?: unknown }).messageId;
  return typeof id === "string" ? id : undefined;
}

export class PostgresAgentRunner extends AgentRunner {
  private readonly live = new Map<string, LiveRun>();

  constructor(
    private readonly store: ThreadStore,
    private readonly options: {
      /** Called when a run could not be written down. The run itself already reached its watchers. */
      onSaveError?: (error: unknown, threadId: string) => void;
    } = {},
  ) {
    super();
  }

  run(request: AgentRunnerRunRequest): Observable<BaseEvent> {
    const current = this.live.get(request.threadId);
    if (current && (current.running || current.stopRequested))
      throw new Error("Thread already running");

    const entry: LiveRun = {
      runId: request.input.runId,
      agent: request.agent,
      subject: new ReplaySubject<BaseEvent>(Infinity),
      running: true,
      stopRequested: false,
    };
    this.live.set(request.threadId, entry);
    void this.drive(request, entry);
    return entry.subject.asObservable();
  }

  private async drive(request: AgentRunnerRunRequest, entry: LiveRun) {
    const { threadId } = request;
    const events: BaseEvent[] = [];
    const emit = (event: BaseEvent) => {
      events.push(event);
      entry.subject.next(event);
    };

    let historic = new Set<string>();
    let parentRunId: string | null = null;
    try {
      historic = new Set(
        (await this.store.rawMessages(threadId)).map((message) => message.id),
      );
      parentRunId = await this.store.lastRunId(threadId);
    } catch {
      // A thread we cannot read yet is a thread with no history; the run still goes ahead.
    }
    /** The run's own new messages only: history is already stored, and storing it twice duplicates it on replay. */
    const freshInput = () => ({
      ...request.input,
      messages: (request.input.messages ?? []).filter(
        (message) => !historic.has(message.id),
      ),
    });

    let interruption: string | undefined;
    try {
      await request.agent.runAgent(request.input, {
        onEvent: ({ event }) => {
          if (event.type === EventType.RUN_STARTED) {
            const started = event as BaseEvent & { input?: unknown };
            if (!started.input) started.input = freshInput();
          }
          emit(event);
        },
      });
    } catch (error) {
      interruption = error instanceof Error ? error.message : String(error);
    }

    if (
      entry.stopRequested &&
      !events.some((event) => event.type === EventType.RUN_STARTED)
    ) {
      const started = {
        type: EventType.RUN_STARTED,
        threadId,
        runId: request.input.runId,
        input: freshInput(),
      } as BaseEvent;
      events.unshift(started);
      entry.subject.next(started);
    }
    const preFinalize = events.length;
    for (const event of finalizeRunEvents(events, {
      stopRequested: entry.stopRequested,
      protocolVersion: (request.input as { protocolVersion?: string })
        .protocolVersion,
      ...(interruption !== undefined
        ? { interruptionMessage: interruption }
        : {}),
    } as Parameters<typeof finalizeRunEvents>[1]))
      entry.subject.next(event as BaseEvent);

    const worthKeeping =
      interruption === undefined || preFinalize > 0 || entry.stopRequested;
    if (worthKeeping) {
      try {
        await this.store.saveRun({
          threadId,
          runId: request.input.runId,
          agentId: request.agent.agentId ?? "default",
          parentRunId,
          events: compactEvents(events),
          messages: Array.isArray(request.agent.messages)
            ? ([...request.agent.messages] as StoredMessage[])
            : [],
        });
      } catch (error) {
        this.options.onSaveError?.(error, threadId);
      }
    }

    if (this.live.get(threadId) === entry) this.live.delete(threadId);
    entry.running = false;
    entry.stopRequested = false;
    entry.subject.complete();
  }

  connect(request: AgentRunnerConnectRequest): Observable<BaseEvent> {
    return new Observable<BaseEvent>((subscriber) => {
      // Taken before the read, so a run that finishes while we read is still replayed from here.
      const running = this.live.get(request.threadId);
      let cancelled = false;
      let follow: { unsubscribe(): void } | undefined;
      void (async () => {
        const emitted = new Set<string>();
        try {
          const stored = compactEvents(
            (await this.store.runEvents(request.threadId)) as BaseEvent[],
          );
          for (const event of stored) {
            if (cancelled) return;
            subscriber.next(event);
            const id = messageIdOf(event);
            if (id) emitted.add(id);
          }
        } catch (error) {
          subscriber.error(error);
          return;
        }
        if (cancelled) return;
        if (!running) {
          subscriber.complete();
          return;
        }
        follow = running.subject.subscribe({
          next: (event) => {
            const id = messageIdOf(event);
            if (id && emitted.has(id)) return;
            subscriber.next(event);
          },
          complete: () => subscriber.complete(),
          error: (error) => subscriber.error(error),
        });
      })();
      return () => {
        cancelled = true;
        follow?.unsubscribe();
      };
    });
  }

  isRunning(request: AgentRunnerIsRunningRequest): Promise<boolean> {
    return Promise.resolve(this.live.get(request.threadId)?.running ?? false);
  }

  stop(request: AgentRunnerStopRequest): Promise<boolean | undefined> {
    const entry = this.live.get(request.threadId);
    if (!entry || !entry.running || entry.stopRequested)
      return Promise.resolve(false);
    if (request.runId !== undefined && entry.runId !== request.runId)
      return Promise.resolve(false);
    entry.stopRequested = true;
    entry.running = false;
    try {
      entry.agent.abortRun();
      return Promise.resolve(true);
    } catch {
      entry.stopRequested = false;
      entry.running = true;
      return Promise.resolve(false);
    }
  }
}
