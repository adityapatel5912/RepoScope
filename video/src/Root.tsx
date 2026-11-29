import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { C, clamp01, ease } from "./theme";
import { FPS, HEIGHT, WIDTH, SCENES, at } from "./timeline";
import { Intro } from "./scenes/Intro";
import { Scene1 } from "./scenes/Scene1";
import { Scene2 } from "./scenes/Scene2";
import { Scene3 } from "./scenes/Scene3";
import { Scene4 } from "./scenes/Scene4";
import { Scene5 } from "./scenes/Scene5";
import { Scene6 } from "./scenes/Scene6";

/** Soft dip between scenes — reads as a clean cut, never a hard flash. */
const Fade: React.FC<{ children: React.ReactNode; inDur?: number; outDur?: number }> = ({
  children,
  inDur = 0.4,
  outDur = 0.4,
}) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const total = durationInFrames / fps;
  const pin = ease.out(clamp01(t / inDur));
  const pout = ease.in(clamp01((total - t) / outDur));
  return <AbsoluteFill style={{ opacity: Math.min(pin, pout) }}>{children}</AbsoluteFill>;
};

const pick = (id: string) => {
  switch (id) {
    case "intro": return <Intro />;
    case "s1": return <Scene1 />;
    case "s2": return <Scene2 />;
    case "s3": return <Scene3 />;
    case "s4": return <Scene4 />;
    case "s5": return <Scene5 />;
    case "s6": return <Scene6 />;
    default: return null;
  }
};

export const RepoScopeVideo: React.FC = () => (
  <AbsoluteFill style={{ background: C.cream }}>
    <Audio src={staticFile("master_audio.m4a")} />
    {SCENES.map((s) => {
      const box = at(s.id);
      return (
        <Sequence key={s.id} from={box.from} durationInFrames={box.durationInFrames} name={s.id}>
          <Fade inDur={s.id === "intro" ? 0.5 : 0.35} outDur={s.id === "tail" ? 0.6 : 0.35}>
            {pick(s.id)}
          </Fade>
        </Sequence>
      );
    })}
  </AbsoluteFill>
);

export { FPS, WIDTH, HEIGHT };
