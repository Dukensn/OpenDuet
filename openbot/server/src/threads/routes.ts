import { Hono } from "hono";
import type { ThreadStore } from "./store";

/**
 * What the platform used to enforce and the runtime, without it, does not: whose thread this is.
 *
 * In SSE mode CopilotKit runs and replays whatever thread id the browser names. So every request
 * that names a thread passes through here first. A thread nobody owns yet is claimed by the person
 * starting it; a thread somebody else owns reads as missing, exactly as the platform answered.
 *
 * The thread routes the browser reads (`/threads`, `/threads/:id/messages`) are served here too,
 * from Postgres and scoped to the person, instead of by the runtime's local fallback, which lists
 * every thread in the process for anyone who asks.
 */
export function createThreadRoutes(options: {
  basePath: string;
  store: ThreadStore;
  identifyUser: (request: Request) => Promise<{ id: string } | null>;
}) {
  const { basePath, store, identifyUser } = options;
  const app = new Hono();

  const userOf = async (request: Request) => {
    try {
      return await identifyUser(request);
    } catch {
      return null;
    }
  };

  app.get(`${basePath}/threads`, async (c) => {
    const user = await userOf(c.req.raw);
    if (!user)
      return c.json({ error: "Sign in to see your conversations." }, 401);
    return c.json(
      await store.listThreads({
        userId: user.id,
        agentId: c.req.query("agentId"),
        includeArchived: c.req.query("includeArchived") === "true",
        limit: Number(c.req.query("limit") ?? 50) || 50,
      }),
    );
  });

  app.get(`${basePath}/threads/:threadId/messages`, async (c) => {
    const user = await userOf(c.req.raw);
    if (!user)
      return c.json({ error: "Sign in to see this conversation." }, 401);
    try {
      return c.json(
        await store.getThreadMessages({
          threadId: c.req.param("threadId"),
          userId: user.id,
        }),
      );
    } catch (error) {
      // A thread with no run yet has no history, which is an empty conversation, not an error.
      if ((error as { status?: unknown }).status === 404)
        return c.json({ messages: [] });
      throw error;
    }
  });

  app.on(["PATCH", "DELETE"], `${basePath}/threads/:threadId`, async (c) => {
    const user = await userOf(c.req.raw);
    if (!user) return c.json({ error: "Sign in first." }, 401);
    const threadId = c.req.param("threadId");
    try {
      if (c.req.method === "DELETE") {
        await store.deleteThread({ threadId, userId: user.id });
        return c.json({ ok: true });
      }
      const body = (await c.req.json().catch(() => ({}))) as {
        name?: string | null;
        archived?: boolean;
      };
      return c.json({
        thread: await store.updateThread({
          threadId,
          userId: user.id,
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(typeof body.archived === "boolean"
            ? { archived: body.archived }
            : {}),
        }),
      });
    } catch (error) {
      if ((error as { status?: unknown }).status === 404)
        return c.json({ error: "No such conversation." }, 404);
      throw error;
    }
  });

  // Every agent call names a thread: in its body for run and connect, in its path for stop.
  app.post(`${basePath}/agent/:agentId/*`, async (c, next) => {
    const action = c.req.path.slice(
      `${basePath}/agent/${c.req.param("agentId")}/`.length,
    );
    const [verb, pathThread] = action.split("/");
    if (verb !== "run" && verb !== "connect" && verb !== "stop") return next();

    let threadId = pathThread ? decodeURIComponent(pathThread) : undefined;
    if (!threadId) {
      const body = (await c.req.raw
        .clone()
        .json()
        .catch(() => null)) as {
        threadId?: unknown;
        input?: { threadId?: unknown };
      } | null;
      const named = body?.threadId ?? body?.input?.threadId;
      threadId = typeof named === "string" ? named : undefined;
    }
    if (!threadId) return next();

    const user = await userOf(c.req.raw);
    if (!user) return c.json({ error: "Sign in to talk to your Bots." }, 401);
    const owner = await store.ownerOf(threadId);
    if (owner === undefined && verb === "run") {
      await store.getOrCreateThread({
        threadId,
        userId: user.id,
        agentId: c.req.param("agentId"),
      });
    } else if (owner !== undefined && owner !== user.id) {
      return c.json({ error: "No such conversation." }, 404);
    }
    return next();
  });

  // The single-route transport carries the same calls inside one envelope. Refused rather than
  // half-guarded: this app's browser never uses it.
  app.post(basePath, (c) =>
    c.json({ error: "Use the per-route endpoints." }, 404),
  );

  return app;
}
