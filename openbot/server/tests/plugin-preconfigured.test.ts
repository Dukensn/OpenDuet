import { describe, expect, test } from "bun:test";
import { catalogueEntry } from "../src/plugins/catalogue";
import {
  grantPreconfiguredToolsAfterConnect,
  isPreconfigured,
  PRECONFIGURED_BY,
  PRECONFIGURED_SERVERS,
  preconfigureConnections,
} from "../src/plugins/preconfigured";

function fakeStore(initial: string[] = []) {
  const servers = new Set(initial);
  const tools = new Map<string, string[]>([
    ["firecrawl", ["firecrawl/firecrawl_search", "firecrawl/firecrawl_scrape"]],
    ["exa", ["exa/web_search_exa"]],
  ]);
  const grants: { ref: string; agentId: string; by: string }[] = [];
  const added: string[] = [];
  const refreshed: { serverId: string; actorId: string }[] = [];
  const store = {
    listServers: async () => [...servers].map((id) => ({ id })),
    addServer: async (input: { key: string; by: string }) => {
      if (input.key === "parallel") throw new Error("vendor down");
      servers.add(input.key);
      added.push(input.key);
      return { id: input.key };
    },
    appTools: async (serverId: string) =>
      (tools.get(serverId) ?? []).map((ref) => ({ ref, read: true })),
    grant: async (_kind: string, ref: string, agentId: string, by: string) => {
      grants.push({ ref, agentId, by });
    },
    listForAgent: async (agentId: string) => ({
      tools: grants
        .filter((grant) => grant.agentId === agentId)
        .map((grant) => ({ ref: grant.ref })),
    }),
    refreshTools: async (serverId: string, actorId: string) => {
      refreshed.push({ serverId, actorId });
      tools.set(serverId, [`${serverId}/notion-search`]);
      return { tools: 1 };
    },
  };
  return { store, grants, added, refreshed };
}

describe("Amend3 preconfigured connectors", () => {
  test("every preconfigured key is a reviewed catalogue entry", () => {
    for (const key of PRECONFIGURED_SERVERS) {
      expect(catalogueEntry(key)).not.toBeNull();
    }
  });

  test("Higgsfield names its reads, so anything that spends credits is a write", () => {
    const entry = catalogueEntry("higgsfield");
    expect(entry?.auth.kind).toBe("user-oauth");
    expect(entry?.readTools).toContain("balance");
    expect(entry?.readTools).not.toContain("generate_video");
  });

  test("adds what is missing, survives a vendor failure, and grants listed tools once", async () => {
    const { store, grants, added } = fakeStore(["firecrawl"]);
    const warnings: string[] = [];
    // biome-ignore lint/suspicious/noExplicitAny: a narrow fake of the store
    const s = store as any;
    const first = await preconfigureConnections({
      store: s,
      agentIds: ["amend3"],
      log: (message) => warnings.push(message),
    });
    expect(added).not.toContain("firecrawl");
    expect(added).toContain("notion");
    expect(added).not.toContain("parallel");
    expect(warnings.some((message) => message.includes("parallel"))).toBe(true);
    expect(first.granted).toBe(3);
    expect(grants.every((grant) => grant.by === PRECONFIGURED_BY)).toBe(true);

    const second = await preconfigureConnections({
      store: s,
      agentIds: ["amend3"],
      log: () => {},
    });
    expect(second.granted).toBe(0);
  });

  test("after a connection, lists as that person and grants the app's tools", async () => {
    const { store, grants, refreshed } = fakeStore(["notion"]);
    await grantPreconfiguredToolsAfterConnect({
      // biome-ignore lint/suspicious/noExplicitAny: a narrow fake of the store
      store: store as any,
      serverId: "notion",
      userId: "user-1",
      agentIds: ["amend3"],
    });
    expect(refreshed).toEqual([{ serverId: "notion", actorId: "user-1" }]);
    expect(grants.map((grant) => grant.ref)).toEqual(["notion/notion-search"]);
  });

  test("leaves apps it does not answer for alone", async () => {
    const { store, refreshed } = fakeStore(["some-custom-server"]);
    await grantPreconfiguredToolsAfterConnect({
      // biome-ignore lint/suspicious/noExplicitAny: a narrow fake of the store
      store: store as any,
      serverId: "some-custom-server",
      userId: "user-1",
      agentIds: ["amend3"],
    });
    expect(refreshed).toEqual([]);
    expect(isPreconfigured("composio-youtube")).toBe(true);
    expect(isPreconfigured("composio-gmail")).toBe(false);
  });
});
