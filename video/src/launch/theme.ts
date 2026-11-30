/**
 * Launch-video design tokens — sampled from frontend/src/styles/tokens.css.
 * See video-pipeline/SPEC_v1_1.md §1 and §8 (Design Bible).
 */

export const T = {
  canvas: "#F3EEE3",
  surface: "#FFFFFF",
  subtle: "#F8F3E7",
  hover: "#EFE8D8",
  ink: "#141414",
  ink2: "#45413A",
  muted: "#837D6E",
  coral: "#F0503C",
  coralDeep: "#D8432F",
  coralSoft: "#FBE9E5",
  success: "#16A34A",
  warning: "#D97706",
  danger: "#DC2626",
  hairline: "#D9D2C0",
  gold: "#C5A059",
  goldDeep: "#9E7B34",
} as const;

export const F = {
  ui: "'Inter', system-ui, -apple-system, sans-serif",
  mono: "'JetBrains Mono', 'Fira Code', monospace",
} as const;

export const SHADOW = {
  ambient:
    "0 24px 64px -16px rgba(22,21,19,0.10), 0 4px 16px -4px rgba(158,123,52,0.08)",
  chip: "2px 2px 0 #141414",
} as const;

/** 8px spacing grid (§8.2) */
export const S = {
  padX: 80,
  padY: 60,
  leftX: 80,
  leftW: 620,
  rightX: 740,
  rightW: 1100,
  gap: 40,
  card: 28,
} as const;

/** 120 BPM @ 30fps → one beat = 15 frames (§8.5) */
export const BEAT = 15;

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;

/** Deterministic easing (no springs needed for stills). */
export const ease = {
  out: (t: number) => 1 - Math.pow(1 - t, 3),
  in: (t: number) => t * t * t,
  inOut: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
};

/** seconds → progress 0..1 over [start, start+dur] */
export const prog = (t: number, start: number, dur: number) => clamp01((t - start) / dur);
