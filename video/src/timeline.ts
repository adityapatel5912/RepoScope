/**
 * Single source of truth for timing. Every scene reads from here so the
 * voiceover, chapter cards and visual beats cannot drift apart.
 *
 * 2026-11 compliance pass:
 *  - silent 7 s title hold removed; the hook starts at 0:02 (frame 120 @ 60 fps)
 *  - scenes 2 and 5 re-voiced (pillar count, pronunciation, impact line)
 *  - total runtime 156 s (2:36) — under the 3:00 ceiling
 */

export const FPS = 60;
export const WIDTH = 2560;
export const HEIGHT = 1440;

export type SceneId = "s1" | "s2" | "s3" | "s4" | "s5" | "s6";

export type Scene = {
  id: SceneId;
  /** seconds, absolute */
  start: number;
  dur: number;
  /** where the voiceover file starts, absolute seconds */
  voStart: number;
  voDur: number;
  chapter: number;
  title: string;
  subtitle: string;
};

/** Measured VO durations (ffprobe, post-normalisation). */
export const VO_DUR = {
  s1: 25.55,
  s2: 18.36,
  s3: 28.11,
  s4: 16.27,
  s5: 29.39,
  s6: 14.84,
} as const;

/** Voiceover begins 2.0 s in — the judge note asked for the hook by 0:02. */
const LEAD = 2.0;

function scene(
  id: SceneId,
  start: number,
  dur: number,
  chapter: number,
  title: string,
  subtitle: string
): Scene {
  return { id, start, dur, chapter, title, subtitle, voStart: start + LEAD, voDur: VO_DUR[id] };
}

export const SCENES: Scene[] = [
  scene("s1", 0.0, 30.0, 1, "The Context & Privacy Gap", "99.9% less context · 5.69M → 7.9k tokens"),
  scene("s2", 30.0, 22.0, 2, "Architecture Graph & Mind Map", "Every file, symbol and import edge on one canvas"),
  scene("s3", 52.0, 32.0, 3, "On-Device Gemini Nano", "Auto Hybrid · Firebase AI Logic · 0 B uploaded"),
  scene("s4", 84.0, 20.0, 4, "6-Engine Security Suite", "Cross-file taint · secrets · injections — triaged locally"),
  scene("s5", 104.0, 33.0, 5, "Cloud Fallback · WASM · Impact", "Firebase AI Logic · in-browser parsing · 3-hop blast radius"),
  scene("s6", 137.0, 19.0, 6, "RepoScope #BuildHybridAI", "Apache-2.0 · verified · live on Vercel"),
];

export const TOTAL_SECONDS = 156.0;
export const TOTAL_FRAMES = Math.round(TOTAL_SECONDS * FPS);

export const getScene = (id: SceneId): Scene => {
  const s = SCENES.find((x) => x.id === id);
  if (!s) throw new Error(`unknown scene ${id}`);
  return s;
};

export const at = (id: SceneId) => {
  const s = getScene(id);
  return { from: Math.round(s.start * FPS), durationInFrames: Math.round(s.dur * FPS) };
};

/**
 * Chapter 5 beat boundaries, derived from the re-voiced audio.
 * Times are LOCAL to scene 5 (seconds), locked to the spoken phrases:
 *   1. Cloud fallback / App Check / quota  → "When Chrome Nano is unavailable…"
 *   2. Tree-sitter WebAssembly             → "Alongside an in-browser…"
 *   3. 3-hop impact                        → "a three-hop impact simulator…"
 *   4. Topological student onboarding      → "and topological student…"
 * Values include the 2.0 s voiceover lead.
 */
export const S5_BEATS = [0.0, 17.2, 21.7, 27.2] as const;

/** Chapter 3 live clip occupies the opening of the scene. */
export const S3_LIVE_END = 9.4;

/**
 * Set true once `recordings/live_nano_query.mp4` exists (captured from the
 * local app). While false, Chapter 3 uses the verified still of the same
 * exchange captured from the running app.
 */
export const HAS_NANO_LIVE = true;
