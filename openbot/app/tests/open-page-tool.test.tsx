import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  test,
} from "bun:test";
import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { cleanup, render } from "@testing-library/react";
import { APP_PAGES, OpenPageCard, pageOf } from "@/lib/copilot/open-page-tool";

beforeAll(() => GlobalRegistrator.register({ url: "http://localhost/" }));
afterEach(cleanup);
afterAll(async () => {
  await GlobalRegistrator.unregister();
});

describe("Amend3: the agent offers any page from Chat", () => {
  test("the card names the page and links to it, without opening anything by itself", () => {
    const view = render(<OpenPageCard page="connections" />);
    const link = view.getByRole("link", { name: /Ouvrir Connexions/ });
    expect(link.getAttribute("href")).toBe("/connections");
  });

  test("only pages the app has are accepted", () => {
    expect(pageOf({ page: "tasks" })).toBe("tasks");
    expect(pageOf({ page: "admin" })).toBeNull();
    expect(pageOf(undefined)).toBeNull();
  });

  test("every page points inside the app", () => {
    for (const page of Object.values(APP_PAGES)) {
      expect(page.to.startsWith("/")).toBe(true);
    }
  });
});
