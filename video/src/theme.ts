/**
 * RepoScope demo — design tokens.
 * Matches the live app's warm "paper" theme, not a generic dark template.
 */

export const C = {
  cream: "#FAF7F0",
  creamDeep: "#F4EFE4",
  creamLine: "#E7E0D3",
  paper: "#FFFFFF",
  ink: "#1A1A1A",
  inkSoft: "#3F3A34",
  muted: "#6B6259",
  faint: "#9A9086",
  emerald: "#10B981",
  emeraldDeep: "#047857",
  sky: "#0EA5E9",
  skyDeep: "#0369A1",
  amber: "#F59E0B",
  amberDeep: "#B45309",
  red: "#DC2626",
  violet: "#7C6BD6",
} as const;

export const FONT = `'Inter','Segoe UI','Segoe UI Variable',system-ui,-apple-system,sans-serif`;
export const MONO = `'Cascadia Code','JetBrains Mono',Consolas,'Courier New',monospace`;

export const SHADOW = {
  card: "0 1px 2px rgba(26,26,26,0.04), 0 8px 24px rgba(26,26,26,0.06)",
  lift: "0 2px 6px rgba(26,26,26,0.06), 0 18px 48px rgba(26,26,26,0.10)",
  deep: "0 30px 80px rgba(26,26,26,0.18)",
} as const;

/** Deterministic easing — no springs so renders are reproducible. */
export const ease = {
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  in: (t: number) => t * t * t,
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuint: (t: number) => 1 - Math.pow(1 - t, 5),
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Progress of a sub-beat that starts at `start` and lasts `dur` seconds. */
export const beat = (frame: number, fps: number, start: number, dur: number) =>
  clamp01((frame / fps - start) / dur);
