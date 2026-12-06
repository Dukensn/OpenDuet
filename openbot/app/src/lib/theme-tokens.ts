/**
 * Amend3's colour tokens (black and white, in the style of ChatGPT) as data, for what cannot read the stylesheet: the interface a Bot writes
 * runs in a sandboxed frame with no access to `styles.css`, so the prompt that tells it how to look
 * (`lib/copilot/generative-ui.ts`) is built from these.
 *
 * The values are the stylesheet's own. `tests/visual-system.test.ts` reads `src/styles.css` and
 * fails when any value here differs from the `--duet-<name>` it stands for, so the two cannot drift.
 */
export type ThemeTokens = {
  surface: string;
  card: string;
  bubble: string;
  tile: string;
  ink: string;
  "ink-2": string;
  "ink-3": string;
  hair: string;
  accent: string;
  "accent-soft": string;
  "on-accent": string;
  "status-done": string;
  "status-needs": string;
  "status-working": string;
  "status-problem": string;
  black: string;
  "on-black": string;
};

export const LIGHT_TOKENS: ThemeTokens = {
  surface: "#ffffff",
  card: "#ffffff",
  bubble: "#f4f4f4",
  tile: "#f4f4f4",
  ink: "#0d0d0d",
  "ink-2": "#5d5d5d",
  "ink-3": "#6b6b6b",
  hair: "rgb(0 0 0 / 10%)",
  accent: "#0d0d0d",
  "accent-soft": "#ececec",
  "on-accent": "#ffffff",
  "status-done": "#147a3a",
  "status-needs": "#8a6100",
  "status-working": "#1d4ed8",
  "status-problem": "#b91c1c",
  black: "#0d0d0d",
  "on-black": "#ffffff",
};

export const DARK_TOKENS: ThemeTokens = {
  surface: "#212121",
  card: "#2a2a2a",
  bubble: "#303030",
  tile: "#2f2f2f",
  ink: "#ececec",
  "ink-2": "#b4b4b4",
  "ink-3": "#9b9b9b",
  hair: "rgb(255 255 255 / 10%)",
  accent: "#ececec",
  "accent-soft": "#3a3a3a",
  "on-accent": "#0d0d0d",
  "status-done": "#4ade80",
  "status-needs": "#fbbf24",
  "status-working": "#7aa2ff",
  "status-problem": "#f87171",
  black: "#ececec",
  "on-black": "#0d0d0d",
};

/** The type scale in px (parity-spec 2.3), the sizes the app's `type-*` utilities draw at 16px. */
export const TYPE_SCALE = {
  display: { size: 24, line: 28, weight: 600 },
  nav: { size: 18, line: 22, weight: 500 },
  body: { size: 17, line: 23, weight: 400 },
  sub: { size: 15, line: 20, weight: 400 },
  caption: { size: 13, line: 16, weight: 400 },
} as const;

/** The radii (parity-spec 2.4), in px. Pills, chips and buttons are fully round. */
export const RADII = { bubble: 20, card: 20, field: 22, tile: 10 } as const;

/** The declarations for one theme, as `--duet-<name>: <value>;` lines. */
export function tokenDeclarations(tokens: ThemeTokens): string {
  return Object.entries(tokens)
    .map(([name, value]) => `--duet-${name}: ${value};`)
    .join(" ");
}
