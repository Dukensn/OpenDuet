import { describe, expect, test } from "bun:test";
import { resolveModelApiKey } from "../src/credentials";
import { reportModelAvailability } from "../src/model-availability-check";
import {
  createModelCompleter,
  GEMINI_CHAT_COMPLETIONS_URL,
} from "../src/routing/model";

const noVault = { readModelSecret: async () => null };

describe("Gemini as the deployment's model", () => {
  test("the key is read from GOOGLE_API_KEY, or GEMINI_API_KEY as AI Studio names it", async () => {
    const read = (environment: Record<string, string>) =>
      resolveModelApiKey({
        encryptionKey: "unused",
        reader: noVault,
        provider: "google",
        keyId: "model",
        environment,
      });
    expect(await read({ GOOGLE_API_KEY: " g-key " })).toBe("g-key");
    expect(await read({ GEMINI_API_KEY: "ai-studio" })).toBe("ai-studio");
    expect(await read({ OPENAI_API_KEY: "not-for-gemini" })).toBeNull();
  });

  test("the availability check asks Google with the AI Studio header", async () => {
    // Asserted, not annotated: TypeScript would otherwise narrow `asked` to `null`, unaware that
    // the fetch stub assigns it.
    let asked = null as { url: string; headers: Record<string, string> } | null;
    const outcome = await reportModelAvailability({
      provider: "google",
      model: "gemini-3.5-flash-lite",
      apiKey: async () => "g-key",
      environment: {},
      log: () => {},
      fetch: (async (
        url: string,
        init: { headers: Record<string, string> },
      ) => {
        asked = { url, headers: init.headers };
        return new Response("{}", { status: 200 });
      }) as unknown as typeof fetch,
    });
    expect(outcome).toEqual({ kind: "available" });
    expect(asked).toEqual({
      url: "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite",
      headers: { "x-goog-api-key": "g-key" },
    });
  });

  test("the router's small call goes to Gemini's OpenAI-compatible endpoint", async () => {
    const original = globalThis.fetch;
    let url = "";
    globalThis.fetch = (async (input: string) => {
      url = input;
      return Response.json({ choices: [{ message: { content: "{}" } }] });
    }) as unknown as typeof fetch;
    try {
      const complete = createModelCompleter({
        model: { provider: "google", defaultModel: "gemini-3.5-flash-lite" },
        resolveApiKey: async () => "g-key",
      });
      expect(await complete("hello")).toBe("{}");
      expect(url).toBe(GEMINI_CHAT_COMPLETIONS_URL);
    } finally {
      globalThis.fetch = original;
    }
  });
});
