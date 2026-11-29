/**
 * Single source of truth for timing. Every scene reads from here so the
 * voiceover, chapter cards and visual beats can never drift apart.
 */

export const FPS = 60;
export const WIDTH = 2560;
export const HEIGHT = 1440;

export type SceneId = "intro" | "s1" | "s2" | "s3" | "s4" | "s5" | "s6" | "tail";

export type Scene = {
  id: SceneId;
  /** seconds, absolute */
  start: number;
  dur: number;
  /** where the voiceover file starts, absolute seconds */
  voStart?: number;
  voFile?: string;
  voDur?: number;
  chapter?: number;
  title?: string;
  subtitle?: string;
};

/** Measured VO durations (ffprobe). */
const VO = {
  s1: 25.55,
  s2: 17.32,
  s3: 28.11,
  s4: 16.27,
  s5: 21.71,
  s6: 14.84,
};

/** Lead-in before narration starts inside each scene. */
const LEAD = 2.0;

function scene(
  id: SceneId,
  start: number,
  dur: number,
  chapter: number,
  title: string,
  subtitle: string,
  voKey?: keyof typeof VO
): Scene {
  const s: Scene = { id, start, dur, chapter, title, subtitle };
  if (voKey) {
    s.voStart = start + LEAD;
    s.voDur = VO[voKey];
    s.voFile = `${voKey}.mp3`;
  }
  return s;
}

const INTRO_DUR = 7.0;

export const SCENES: Scene[] = [
  { id: "intro", start: 0, dur: INTRO_DUR },
  scene(
    "s1",
    INTRO_DUR,
    30.5,
    1,
    "The Context & Privacy Gap",
    "99.94% AST + PageRank compression — 5.9M tokens to 3,500",
    "s1"
  ),
  scene(
    "s2",
    INTRO_DUR + 30.5,
    21.0,
    2,
    "Architecture Graph & Mind Map",
    "Every file, symbol and import edge on one canvas",
    "s2"
  ),
  scene(
    "s3",
    INTRO_DUR + 51.5,
    32.5,
    3,
    "On-Device Gemini Nano",
    "Auto Hybrid · Firebase AI Logic · 0 B uploaded",
    "s3"
  ),
  scene(
    "s4",
    INTRO_DUR + 84.0,
    20.5,
    4,
    "6-Engine Security Suite",
    "Cross-file taint, secrets and injections — triaged locally",
    "s4"
  ),
  scene(
    "s5",
    INTRO_DUR + 104.5,
    26.5,
    5,
    "Cloud Fallback · WASM · Impact",
    "App Check guardrails, in-browser parsing, 3-hop blast radius",
    "s5"
  ),
  scene(
    "s6",
    INTRO_DUR + 131.0,
    19.0,
    6,
    "RepoScope #BuildHybridAI",
    "Apache-2.0 · verified · live on Vercel",
    "s6"
  ),
  { id: "tail", start: INTRO_DUR + 150.0, dur: 3.0 },
];

export const TOTAL_SECONDS = SCENES[SCENES.length - 1].start + SCENES[SCENES.length - 1].dur;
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
