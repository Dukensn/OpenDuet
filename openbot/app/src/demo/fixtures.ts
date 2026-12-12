/** The answers demo mode gives. Shapes follow what each screen reads; values are made up. */
export type DemoRoute = {
  method?: string;
  path: string | RegExp;
  respond: (request: { url: URL; init?: RequestInit }) => unknown;
};

const now = new Date().toISOString();
const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 3_600_000).toISOString();

export const demoUser = {
  id: "demo-user",
  email: "demo@example.com",
  name: "Démo",
  image: null,
  role: "admin" as const,
  onboarding: { step: 99, completedAt: now },
};

const bot = {
  id: "openduet",
  name: "Amend3",
  title: "Assistant",
  roleDescription: "Votre assistant proactif (mode démo).",
  avatarSeed: "openduet",
  visibility: "public",
  endpoint: null,
  builtIn: true,
  hasAuth: false,
  hasCallbackToken: false,
  hidden: false,
  pinned: true,
  systemOwned: true,
  canManage: true,
  mine: true,
};

const channel = {
  id: "demo-channel",
  name: "Everything",
  agentIds: ["openduet"],
  threadId: "demo-thread",
  active: true,
  lastMessageAt: hoursAgo(1),
  summary: "Conversation de démo",
  lastMessage: "Bonjour ! Je suis en mode démo.",
  lastMessageAgentId: "openduet",
  createdAt: hoursAgo(24),
  pinned: false,
  lastReadAt: now,
  taskId: null,
  openduetChannel: false,
  busy: false,
};

const demoRoutine = (
  id: string,
  schedule: string,
  instruction: string,
  lastStatus: "succeeded" | null,
  nextInHours: number,
) => ({
  id,
  agentId: "openduet",
  schedule,
  timezone: "Europe/Paris",
  instruction,
  channel: { id: "demo-channel", name: "Everything", gone: false },
  enabled: true,
  nextRunAt: new Date(Date.now() + nextInHours * 3_600_000).toISOString(),
  lastRun: lastStatus ? { status: lastStatus, at: hoursAgo(9) } : null,
});

const demoSkill = (slug: string, title: string, summary: string) => ({
  id: `skill-${slug}`,
  slug,
  ownerUserId: "demo-user",
  title,
  summary,
  instructions: summary,
  origin: "user",
  installedBy: "demo-user",
  grantedTo: ["openduet"],
  tools: [],
});

const task = (
  id: string,
  title: string,
  status: string,
  why: string,
  next: string | null,
) => ({
  id,
  botId: "openduet",
  channelId: `demo-task-${id}`,
  threadId: `demo-task-thread-${id}`,
  title,
  why,
  origin: "suggestion",
  suggestionId: null,
  sourceApp: null,
  sourceLink: null,
  fromChannelId: null,
  status,
  failure: null,
  failedAt: null,
  next,
  resolvedAt: status === "resolved" ? hoursAgo(2) : null,
  createdAt: hoursAgo(5),
  updatedAt: hoursAgo(1),
});

const tasks = [
  task(
    "1",
    "Choisir l'accroche de la vidéo IA",
    "needs_input",
    "Trois accroches proposées pour ta prochaine vidéo.",
    "Laquelle on garde : la question, le chiffre ou l'histoire ?",
  ),
  task(
    "2",
    "Écrire le script : 5 outils IA pour créateurs",
    "working",
    "Pour ta vidéo YouTube de jeudi.",
    null,
  ),
  task(
    "3",
    "Veille du matin : les sujets tendance de ta niche",
    "ready_for_review",
    "Chaque matin à 7 h.",
    "5 sujets et un résumé sont prêts.",
  ),
];

export const demoRoutes: DemoRoute[] = [
  { path: "/api/me", respond: () => ({ user: demoUser }) },
  {
    path: "/api/capabilities",
    respond: () => ({
      authProviders: [],
      passwordSignIn: false,
      ssoConfigured: false,
      ssoRequired: false,
    }),
  },
  { path: "/api/agents", respond: () => ({ agents: [bot] }) },
  { path: "/api/agents/openduet", respond: () => ({ agent: bot }) },
  {
    path: "/api/agents/capabilities",
    respond: () => ({ capabilities: { builtInAvailable: true } }),
  },
  {
    path: "/api/channels",
    respond: () => ({ channels: [channel], nextCursor: null }),
  },
  { path: "/api/channels/demo-channel", respond: () => ({ channel }) },
  {
    path: "/api/routines",
    respond: () => ({
      routines: [
        demoRoutine(
          "r1",
          "0 8 * * 1-5",
          "Veille du matin : les sujets tendance de ma niche, un résumé et une idée de script.",
          "succeeded",
          15,
        ),
        demoRoutine(
          "r2",
          "0 17 * * 5",
          "Bilan de la semaine : ce qui a marché sur mes vidéos et les idées pour la semaine prochaine.",
          null,
          72,
        ),
      ],
      sweep: { lastSweptAt: hoursAgo(0.1), working: true },
    }),
  },
  {
    path: "/api/plugins",
    respond: () => ({
      catalogue: [],
      servers: [],
      skills: [
        demoSkill(
          "devis",
          "Rédiger un devis",
          "Prépare un devis à partir d'une demande client.",
        ),
        demoSkill(
          "relance",
          "Relancer un client",
          "Écrit une relance polie pour une facture ou un devis sans réponse.",
        ),
      ],
      botsMayCallBack: true,
      redirectUri: null,
      composioConfigured: false,
      authorizesPerAction: false,
    }),
  },
  {
    path: "/api/settings/instructions",
    respond: () => ({
      instructions:
        "Réponds toujours en français, avec un ton chaleureux et professionnel. Tutoie les clients seulement s'ils te tutoient.",
    }),
  },
  { method: "POST", path: "/api/channels/morning-brief", respond: () => ({}) },
  {
    path: /^\/api\/channels\/demo-task-[^/]+$/,
    respond: ({ url }) => {
      const id = url.pathname.split("demo-task-")[1];
      const t = tasks.find((x) => x.id === id) ?? tasks[0];
      return {
        channel: {
          ...channel,
          id: t.channelId,
          threadId: t.threadId,
          name: t.title,
          summary: t.title,
          taskId: t.id,
        },
      };
    },
  },
  {
    path: /^\/api\/openduet\/tasks\/[^/]+\/report$/,
    respond: ({ url }) => ({
      report: {
        taskId: url.pathname.split("/")[4],
        entries: [
          {
            kind: "update",
            id: "u1",
            text: "J'ai lu le message et préparé un brouillon de réponse.",
            at: hoursAgo(2),
          },
          {
            kind: "update",
            id: "u2",
            text: "Il me manque le prix à indiquer : peux-tu me le donner ?",
            at: hoursAgo(1),
          },
        ],
        resources: [
          {
            kind: "email",
            id: "e1",
            from: "Marie Dupont",
            subject: "Demande de devis",
            at: hoursAgo(20),
            link: null,
          },
        ],
      },
    }),
  },
  { path: "/api/openduet/tasks", respond: () => ({ tasks }) },
  {
    path: /^\/api\/openduet\/tasks\/[^/]+$/,
    respond: ({ url }) => ({
      task: tasks.find((t) => url.pathname.endsWith(`/${t.id}`)) ?? tasks[0],
    }),
  },
  {
    path: "/api/approvals",
    respond: () => ({
      enabled: true,
      requests: [],
      questions: [],
      rules: [],
      teamRules: [],
    }),
  },
  {
    path: "/api/settings/preferences",
    respond: () => ({
      preferences: {
        messageListEmphasis: "thread",
        selfHostBannerDismissed: true,
      },
    }),
  },
  { path: "/api/bots/attention", respond: () => ({ bots: [] }) },
  { path: "/api/sandboxed/published", respond: () => ({ components: [] }) },
  { path: "/api/sandboxed", respond: () => ({ components: [] }) },
  {
    path: "/api/admin/enterprise/me",
    respond: () => ({ capabilities: {}, enforced: false }),
  },
  {
    method: "PUT",
    path: "/api/components/catalogue",
    respond: () => ({ ok: true }),
  },
  {
    path: /^\/api\/plugins\/for\/[^/]+$/,
    respond: () => ({ tools: [], skills: [] }),
  },
  { path: "/api/openduet/pages", respond: () => ({ pages: [] }) },
  {
    path: /^\/api\/computers\/[^/]+\/control$/,
    respond: () => ({ holder: "bot" }),
  },
  { path: "/api/proactive/suggestions", respond: () => ({ suggestions: [] }) },
  {
    path: "/api/voice/sessions",
    respond: () => ({ sessions: [], nextCursor: null }),
  },
  { path: /^\/api\/plugins\/for\/[^/]+\/apps$/, respond: () => ({ apps: [] }) },
  {
    path: /^\/api\/components\/for-agent\//,
    respond: () => ({ components: [] }),
  },
  {
    path: "/api/openduet/channels",
    respond: () => ({ everythingId: "demo-channel", channels: [] }),
  },
  {
    path: /^\/api\/bots\/[^/]+\/activity$/,
    respond: () => ({
      activity: { inProgress: [], scheduled: [], completed: [] },
    }),
  },
  {
    path: /^\/api\/copilotkit\/threads\/[^/]+\/messages$/,
    respond: () => ({ messages: demoHistory }),
  },
  {
    method: "POST",
    path: /^\/api\/channels\/[^/]+\/(busy|activity)$/,
    respond: () => ({ ok: true }),
  },
  // The chat runtime, answered as an SSE-mode CopilotKit runtime with one agent.
  {
    path: "/api/copilotkit/info",
    respond: () => ({
      version: "demo",
      mode: "sse",
      agents: { openduet: { description: "Amend3 (mode démo)" } },
    }),
  },
  {
    method: "POST",
    path: /^\/api\/copilotkit\/agent\/[^/]+\/connect$/,
    respond: () => eventStream([]),
  },
  {
    method: "POST",
    path: /^\/api\/copilotkit\/agent\/[^/]+\/run$/,
    respond: ({ init }) => demoReply(init),
  },
  {
    method: "POST",
    path: /^\/api\/copilotkit\/agent\/[^/]+\/stop/,
    respond: () => ({ stopped: true }),
  },
];

const demoHistory = [
  {
    id: "demo-m1",
    role: "user",
    content: "Bonjour, qu'est-ce que tu sais faire ?",
  },
  {
    id: "demo-m2",
    role: "assistant",
    content:
      "Salut ! Je suis Amend3, ton employé de créateur de contenu. Je fais ta veille, je te propose des idées de vidéos, " +
      "j'écris tes scripts et tes accroches, et je prépare ton calendrier de publication. Pour commencer, dis-moi : " +
      "quelle est ta niche ? (Ici, je suis en **mode démo** : je te répondrai avec un message d'exemple.)",
  },
];

const DEMO_ANSWER =
  "Je suis en **mode démo** : l'interface fonctionne, mais je ne suis pas encore relié à un serveur ni à un modèle d'IA. " +
  "Une fois branché, je ferai ta veille, je t'écrirai des scripts et je retiendrai ce qui marche sur ta chaîne.";

function demoReply(init?: RequestInit): Response {
  let threadId = "demo-thread";
  let runId: string = crypto.randomUUID();
  try {
    const body = JSON.parse(String(init?.body ?? "{}")) as {
      threadId?: string;
      runId?: string;
    };
    threadId = body.threadId ?? threadId;
    runId = body.runId ?? runId;
  } catch {}
  const messageId = crypto.randomUUID();
  const words = DEMO_ANSWER.split(/(?<= )/);
  return eventStream(
    [
      { type: "RUN_STARTED", threadId, runId },
      { type: "TEXT_MESSAGE_START", messageId, role: "assistant" },
      ...words.map((delta) => ({
        type: "TEXT_MESSAGE_CONTENT",
        messageId,
        delta,
      })),
      { type: "TEXT_MESSAGE_END", messageId },
      { type: "RUN_FINISHED", threadId, runId },
    ],
    30,
  );
}

function eventStream(events: unknown[], delayMs = 0): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      for (const event of events) {
        if (delayMs)
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`),
        );
      }
      controller.close();
    },
  });
  return new Response(stream, {
    headers: { "content-type": "text/event-stream" },
  });
}
