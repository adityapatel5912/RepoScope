/**
 * Beat-snapped timeline for RepoScopeLaunch (1920x1080 @ 30fps).
 * 120 BPM => 1 beat = 15 frames (0.5s). Every scene boundary is beat-aligned.
 * Total runtime: 176.0s (5280 frames), safely under the 179s / 180s ceiling.
 */

export const LAUNCH_FPS = 30;
export const LAUNCH_WIDTH = 1920;
export const LAUNCH_HEIGHT = 1080;

export type LaunchSceneId =
  | "s01"
  | "s02"
  | "s03"
  | "s04"
  | "s05"
  | "s06"
  | "s07"
  | "s08";

export type LaunchSceneSpec = {
  id: LaunchSceneId;
  name: string;
  startSec: number;
  durSec: number;
};

export const LAUNCH_SCENES: LaunchSceneSpec[] = [
  { id: "s01", name: "01 Kinetic Title", startSec: 0, durSec: 8 },
  { id: "s02", name: "02 Live Repository & AST Graph", startSec: 8, durSec: 26 },
  { id: "s03", name: "03 Hybrid Architecture Flow", startSec: 34, durSec: 15 },
  { id: "s04", name: "04 On-Device Gemini Nano", startSec: 49, durSec: 15 },
  { id: "s05", name: "05 Firebase AI Logic Cloud Fallback", startSec: 64, durSec: 23 },
  { id: "s06", name: "06 Engineering Workflows", startSec: 87, durSec: 53 },
  { id: "s07", name: "07 Verified Metrics", startSec: 140, durSec: 24 },
  { id: "s08", name: "08 Outro CTA", startSec: 164, durSec: 12 },
];

export const LAUNCH_TOTAL_SECONDS = 176;
export const LAUNCH_TOTAL_FRAMES = LAUNCH_TOTAL_SECONDS * LAUNCH_FPS; // 5280

export const sceneBox = (id: LaunchSceneId) => {
  const s = LAUNCH_SCENES.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown launch scene ${id}`);
  return {
    from: Math.round(s.startSec * LAUNCH_FPS),
    durationInFrames: Math.round(s.durSec * LAUNCH_FPS),
    startSec: s.startSec,
    durSec: s.durSec,
  };
};

/** Sub-clip timings inside Scene 02 (26s = 780f): GithubRepo (14.5s) + RepoGraph (11.5s) */
export const S02_SPLIT_FRAMES = 435; // 14.5s * 30fps (beat multiple of 15)

/** Sub-clip timings inside Scene 05 (23s = 690f): Cloud_Fallback (13.0s) + Cloud_Fallback_Hover (10.0s) */
export const S05_SPLIT_FRAMES = 390; // 13.0s * 30fps

/** Sub-clip segments inside Scene 06 (53s = 1590f): all aligned to 15-frame beats */
export const S06_SEGMENTS = [
  {
    key: "mindmap",
    label: "5-Pillar Mind Map",
    tag: "System decomposition · 632 files",
    from: 0,
    durationInFrames: 210, // 7.0s
    src: "clips/MindMap.mp4",
    width: 1396,
    height: 730,
    rate: 0.87,
    kind: "landscape" as const,
  },
  {
    key: "impact",
    label: "3-Hop Blast Radius",
    tag: "CRITICAL · 10/10 · 59 impacted",
    from: 210,
    durationInFrames: 450, // 15.0s
    src: "clips/Impact.mp4",
    width: 450,
    height: 726,
    rate: 1.21,
    kind: "portrait" as const,
  },
  {
    key: "student",
    label: "Interactive Code Tours",
    tag: "256 SCC components · 481 DAG edges",
    from: 660,
    durationInFrames: 480, // 16.0s
    src: "clips/Student.mp4",
    width: 478,
    height: 862,
    rate: 1.4,
    kind: "portrait" as const,
  },
  {
    key: "security",
    label: "6-Engine Security Suite",
    tag: "59 findings · 11 critical · local SARIF",
    from: 1140,
    durationInFrames: 450, // 15.0s
    src: "clips/Security.mp4",
    width: 374,
    height: 600,
    rate: 1.27,
    kind: "portrait" as const,
  },
] as const;
