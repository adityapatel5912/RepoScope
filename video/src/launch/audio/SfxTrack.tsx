import React from "react";
import { Audio, Sequence, staticFile } from "remotion";
import {
  LAUNCH_FPS,
  LAUNCH_SCENES,
  S02_SPLIT_FRAMES,
  S05_SPLIT_FRAMES,
  S06_SEGMENTS,
  sceneBox,
} from "../timeline";

type Cue = {
  frame: number;
  file: string;
  volume: number;
  durFrames: number;
};

const CUES: Cue[] = (() => {
  const list: Cue[] = [];

  // Scene 01 (0:00-0:08): Card appear + context collapse impact + verified chime
  list.push({ frame: 14, file: "audio/sfx/pop.mp3", volume: 0.55, durFrames: 28 });
  list.push({ frame: 108, file: "audio/sfx/whoosh-short.mp3", volume: 0.55, durFrames: 24 });
  list.push({ frame: 122, file: "audio/sfx/impact-bass-1.mp3", volume: 0.7, durFrames: 70 });
  list.push({ frame: 144, file: "audio/sfx/chime.mp3", volume: 0.48, durFrames: 80 });

  // Scene transitions (02..08)
  for (const s of LAUNCH_SCENES) {
    if (s.id === "s01") continue;
    const isMajor = s.id === "s03" || s.id === "s06" || s.id === "s08";
    list.push({
      frame: Math.round(s.startSec * LAUNCH_FPS),
      file: isMajor ? "audio/sfx/whoosh.mp3" : "audio/sfx/whoosh-short.mp3",
      volume: isMajor ? 0.6 : 0.52,
      durFrames: 24,
    });
  }

  // Scene 02: Repo card pop -> AST Graph click transition
  const s02 = sceneBox("s02");
  list.push({ frame: s02.from + 20, file: "audio/sfx/pop.mp3", volume: 0.5, durFrames: 28 });
  list.push({
    frame: s02.from + S02_SPLIT_FRAMES,
    file: "audio/sfx/click.mp3",
    volume: 0.62,
    durFrames: 18,
  });

  // Scene 03: Architecture card + Gold Router lock-in ping
  const s03 = sceneBox("s03");
  list.push({ frame: s03.from + 24, file: "audio/sfx/pop.mp3", volume: 0.52, durFrames: 28 });
  list.push({ frame: s03.from + 48, file: "audio/sfx/ping.mp3", volume: 0.45, durFrames: 45 });

  // Scene 04: 3 checklist cards + cursor hover click-soft + 100% VERIFIED chime (no mismatched typing)
  const s04 = sceneBox("s04");
  list.push({ frame: s04.from + 15, file: "audio/sfx/pop.mp3", volume: 0.5, durFrames: 28 });
  list.push({ frame: s04.from + 30, file: "audio/sfx/pop.mp3", volume: 0.5, durFrames: 28 });
  list.push({ frame: s04.from + 45, file: "audio/sfx/pop.mp3", volume: 0.5, durFrames: 28 });
  list.push({ frame: s04.from + 218, file: "audio/sfx/click-soft.mp3", volume: 0.6, durFrames: 18 });
  list.push({ frame: s04.from + 230, file: "audio/sfx/chime.mp3", volume: 0.5, durFrames: 80 });

  // Scene 05: Cloud answer 3.35s stream burst (aligned to text stream ~4.5s in Cloud_Fallback) + Hover cut
  const s05 = sceneBox("s05");
  list.push({ frame: s05.from + 145, file: "audio/sfx/typing-stream.mp3", volume: 0.45, durFrames: 105 });
  list.push({
    frame: s05.from + S05_SPLIT_FRAMES,
    file: "audio/sfx/click-soft.mp3",
    volume: 0.65,
    durFrames: 18,
  });
  list.push({
    frame: s05.from + S05_SPLIT_FRAMES + 24,
    file: "audio/sfx/pop.mp3",
    volume: 0.52,
    durFrames: 28,
  });

  // Scene 06: 4 Engineering workflow rail switches
  const s06 = sceneBox("s06");
  for (const seg of S06_SEGMENTS) {
    if (seg.from > 0) {
      list.push({
        frame: s06.from + seg.from,
        file: "audio/sfx/click.mp3",
        volume: 0.62,
        durFrames: 18,
      });
      list.push({
        frame: s06.from + seg.from + 12,
        file: "audio/sfx/pop.mp3",
        volume: 0.48,
        durFrames: 28,
      });
    }
  }

  // Scene 07: 6 Verified metric cards staggered ping hits
  const s07 = sceneBox("s07");
  for (let i = 0; i < 6; i++) {
    list.push({
      frame: s07.from + 15 + i * 15,
      file: "audio/sfx/ping.mp3",
      volume: 0.45,
      durFrames: 45,
    });
  }

  // Scene 08: Outro bass landing + 3 CTA pills + resolving chime
  const s08 = sceneBox("s08");
  list.push({ frame: s08.from + 4, file: "audio/sfx/impact-bass-1.mp3", volume: 0.72, durFrames: 70 });
  list.push({ frame: s08.from + 36, file: "audio/sfx/pop.mp3", volume: 0.55, durFrames: 28 });
  list.push({ frame: s08.from + 48, file: "audio/sfx/chime.mp3", volume: 0.52, durFrames: 80 });

  return list;
})();

/**
 * Curated studio micro-SFX layer (Pixabay license via media-use library).
 * Zero music bed — left clean so user can layer subtle BGM afterwards.
 */
export const SfxTrack: React.FC = () => (
  <>
    {CUES.map((c, idx) => (
      <Sequence key={`${idx}-${c.frame}-${c.file}`} from={c.frame} durationInFrames={c.durFrames}>
        <Audio src={staticFile(c.file)} volume={c.volume} />
      </Sequence>
    ))}
  </>
);
