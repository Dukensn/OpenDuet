/**
 * Amend3's connectors, set up before the creator ever opens the Connexions page.
 *
 * WHY. A content creator should not have to know what an MCP server is. Every connector Amend3
 * needs is added at startup, and its tools are given to the deployment's own agents, so the only
 * thing left for the creator is to press « Connecter » on the apps that need their account.
 *
 * THREE KINDS, three moments:
 * - Keyless servers (Firecrawl, Exa, Parallel, Routines): added and granted at startup, ready at once.
 * - Per-person OAuth servers (Notion, Google, Higgsfield): added at startup, but nobody can list their
 *   tools before somebody has connected. So they are granted right after a connection, by
 *   {@link grantPreconfiguredToolsAfterConnect}, called from the OAuth callback.
 * - Composio apps (YouTube, Instagram…): only when the deployment holds a Composio key.
 *
 * WRITES STAY GUARDED. Granting a write tool lets the agent ASK to use it: the action policy (the
 * « Règles de validation » page) still decides whether it waits for the creator's approval.
 *
 * Every step here is best effort. A vendor that is down at startup must never stop the server: the
 * failure is logged and the next restart, or the next connection, tries again.
 */
import { enableComposioApp } from "./route-groups/composio-apps";
import type { PluginRouteContext } from "./route-groups/context";
import type { PluginStore } from "./store";

/** Catalogue keys added at startup, in the order the Connexions page lists them. */
export const PRECONFIGURED_SERVERS: readonly string[] = Object.freeze([
  "firecrawl",
  "exa",
  "parallel",
  "routines",
  "notion",
  "google-drive",
  "google-workspace",
  "higgsfield",
]);

/** Composio apps added when the deployment holds a Composio key. Slugs as Composio spells them. */
export const PRECONFIGURED_COMPOSIO_APPS: readonly string[] = Object.freeze([
  "youtube",
  "instagram",
  "facebook",
  "tiktok",
  "linkedin",
  "twitter",
]);

/** Who the audit trail says set these up. */
export const PRECONFIGURED_BY = "amend3:preconfigured";

const COMPOSIO_ROW_PREFIX = "composio-";

type Log = (message: string) => void;

type PreconfigureStore = Pick<
  PluginStore,
  "listServers" | "addServer" | "appTools" | "grant" | "listForAgent"
>;

/** Every server this module answers for, Composio rows included. */
export function isPreconfigured(serverId: string): boolean {
  if (PRECONFIGURED_SERVERS.includes(serverId)) return true;
  return (
    serverId.startsWith(COMPOSIO_ROW_PREFIX) &&
    PRECONFIGURED_COMPOSIO_APPS.includes(
      serverId.slice(COMPOSIO_ROW_PREFIX.length),
    )
  );
}

/**
 * Give each agent every tool a preconfigured server advertises that it does not hold yet.
 *
 * Idempotent: a tool already granted is left alone. The flip side, accepted for a one-click product:
 * a single tool somebody took away by hand is granted again at the next restart or connection.
 */
export async function grantPreconfiguredTools(
  store: Pick<PreconfigureStore, "appTools" | "grant" | "listForAgent">,
  serverIds: readonly string[],
  agentIds: readonly string[],
  log: Log = console.warn,
): Promise<number> {
  let granted = 0;
  for (const agentId of agentIds) {
    let held: Set<string>;
    try {
      held = new Set(
        (await store.listForAgent(agentId)).tools.map((tool) => tool.ref),
      );
    } catch (error) {
      log(`Amend3: could not read ${agentId}'s tools (${String(error)}).`);
      continue;
    }
    for (const serverId of serverIds) {
      let tools: { ref: string }[];
      try {
        tools = await store.appTools(serverId);
      } catch (error) {
        log(`Amend3: could not list ${serverId}'s tools (${String(error)}).`);
        continue;
      }
      for (const { ref } of tools) {
        if (held.has(ref)) continue;
        await store.grant("mcp", ref, agentId, PRECONFIGURED_BY);
        held.add(ref);
        granted += 1;
      }
    }
  }
  return granted;
}

/**
 * Add every preconfigured connector that is not there yet, then grant what can be granted now.
 *
 * Only ADDS. A connector an administrator removed comes back on the next restart, which is the
 * point: Amend3 promises these apps, so the deployment keeps them.
 */
export async function preconfigureConnections(input: {
  store: PreconfigureStore;
  agentIds: readonly string[];
  composio?: Pick<
    PluginRouteContext,
    "store" | "composio" | "activeProvider" | "activeVendor"
  >;
  log?: Log;
}): Promise<{ added: string[]; granted: number }> {
  const log = input.log ?? console.warn;
  const added: string[] = [];
  const present = new Set(
    (await input.store.listServers()).map((server) => server.id),
  );

  for (const key of PRECONFIGURED_SERVERS) {
    if (present.has(key)) continue;
    try {
      await input.store.addServer({ key, by: PRECONFIGURED_BY });
      added.push(key);
    } catch (error) {
      log(`Amend3: could not add ${key} (${String(error)}).`);
    }
  }

  if (input.composio?.composio) {
    for (const slug of PRECONFIGURED_COMPOSIO_APPS) {
      if (present.has(`${COMPOSIO_ROW_PREFIX}${slug}`)) continue;
      const outcome = await enableComposioApp(
        input.composio,
        slug,
        PRECONFIGURED_BY,
      ).catch((error: unknown) => ({
        ok: false as const,
        error: String(error),
      }));
      if (outcome.ok) added.push(`${COMPOSIO_ROW_PREFIX}${slug}`);
      else
        log(`Amend3: could not add ${slug} from Composio (${outcome.error}).`);
    }
  }

  const servers = (await input.store.listServers())
    .map((server) => server.id)
    .filter(isPreconfigured);
  const granted = await grantPreconfiguredTools(
    input.store,
    servers,
    input.agentIds,
    log,
  );
  return { added, granted };
}

/**
 * Right after somebody connected an app: list its tools as them, and grant them to the agents.
 *
 * This is the only moment a per-person OAuth server's tools can be known, see the module comment.
 * Never throws: the person is already connected, and a failure here is fixed by Refresh tools.
 */
export async function grantPreconfiguredToolsAfterConnect(input: {
  store: Pick<
    PluginStore,
    "refreshTools" | "appTools" | "grant" | "listForAgent"
  >;
  serverId: string;
  userId: string;
  agentIds: readonly string[];
  log?: Log;
}): Promise<void> {
  const log = input.log ?? console.warn;
  if (!isPreconfigured(input.serverId)) return;
  try {
    await input.store.refreshTools(input.serverId, input.userId);
    await grantPreconfiguredTools(
      input.store,
      [input.serverId],
      input.agentIds,
      log,
    );
  } catch (error) {
    log(
      `Amend3: ${input.serverId} is connected but its tools could not be granted yet (${String(error)}).`,
    );
  }
}
