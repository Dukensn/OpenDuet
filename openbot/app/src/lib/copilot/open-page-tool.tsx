import { IconArrowUpRight } from "@tabler/icons-react";
import { Link, useRouter } from "@tanstack/react-router";
import { z } from "zod";
import { DuetIcon, type DuetIconName } from "@/components/duet/icons";
import { useFrontendTool } from "./approval-tools";

/**
 * Amend3: everything the app offers can be reached from Chat.
 *
 * The creator asks "montre mes tâches" or "je veux connecter Notion", and the agent answers with a
 * card that opens that page. A card and not a jump: taking somebody away from the conversation they
 * are typing in is the agent deciding for them, and a tap keeps that decision theirs.
 */
export const OPEN_PAGE_TOOL = "open_app_page";

export const APP_PAGES = {
  tasks: { to: "/tasks", label: "Tâches", icon: "tasks" },
  creations: { to: "/make", label: "Créations", icon: "sparkle" },
  connections: { to: "/connections", label: "Connexions", icon: "plug" },
  routines: { to: "/routines", label: "Automatisations", icon: "repeat" },
  skills: { to: "/capabilities", label: "Compétences", icon: "box" },
  approvals: {
    to: "/settings/approvals",
    label: "Règles de validation",
    icon: "shieldCheck",
  },
  settings: { to: "/settings", label: "Réglages", icon: "settings" },
} as const satisfies Record<
  string,
  { to: string; label: string; icon: DuetIconName }
>;

export type AppPage = keyof typeof APP_PAGES;

const PAGE_NAMES = Object.keys(APP_PAGES) as [AppPage, ...AppPage[]];

const DESCRIPTION =
  "Show the creator a card that opens one page of this app, when they ask to see or change something that lives there: their tasks (tasks), what you made (creations), connecting an app such as Notion, Google or YouTube (connections), scheduled work like the morning watch (routines), skills (skills), what needs their approval (approvals), or their settings (settings). The card is a button they tap; nothing opens by itself. Say in one short sentence what they will find there.";

const parameters = z.object({
  page: z.enum(PAGE_NAMES).describe("Which page to offer"),
});

/** The page a call names, or null when it names none this app has. */
export function pageOf(args: unknown): AppPage | null {
  const parsed = parameters.safeParse(args);
  return parsed.success ? parsed.data.page : null;
}

export function OpenPageCard({ page }: { page: AppPage }) {
  const router = useRouter({ warn: false });
  const target = APP_PAGES[page];
  const className =
    "my-2 flex min-h-12 w-fit items-center gap-3 rounded-[22px] border border-duet-hair bg-duet-card px-4 py-2 font-medium text-duet-ink transition-colors hover:bg-duet-tile focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-duet-accent/40";
  const body = (
    <>
      <DuetIcon name={target.icon} size={20} />
      Ouvrir {target.label}
      <IconArrowUpRight aria-hidden size={18} />
    </>
  );
  // A transcript drawn on its own, as tests do, has no router to open the page with.
  return router ? (
    <Link className={className} data-open-page={page} to={target.to}>
      {body}
    </Link>
  ) : (
    <a className={className} data-open-page={page} href={target.to}>
      {body}
    </a>
  );
}

export function OpenPageTool() {
  useFrontendTool({
    name: OPEN_PAGE_TOOL,
    description: DESCRIPTION,
    parameters,
    handler: async ({ page }: { page: AppPage }) =>
      `Shown: a card that opens ${APP_PAGES[page].label}. The creator taps it when they want to go.`,
    render: ({ args }: { args: unknown }) => {
      const page = pageOf(args);
      return page ? <OpenPageCard page={page} /> : null;
    },
  });
  return null;
}
