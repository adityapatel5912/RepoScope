import React from "react";
import { Composition } from "remotion";
import { RepoScopeVideo } from "./Root";
import { FPS, HEIGHT, TOTAL_FRAMES, WIDTH } from "./timeline";
import { RepoScopeLaunch } from "./launch/RepoScopeLaunch";
import {
  LAUNCH_FPS,
  LAUNCH_HEIGHT,
  LAUNCH_TOTAL_FRAMES,
  LAUNCH_WIDTH,
} from "./launch/timeline";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition
      id="RepoScope"
      component={RepoScopeVideo}
      durationInFrames={TOTAL_FRAMES}
      fps={FPS}
      width={WIDTH}
      height={HEIGHT}
    />
    <Composition
      id="RepoScopeLaunch"
      component={RepoScopeLaunch}
      durationInFrames={LAUNCH_TOTAL_FRAMES}
      fps={LAUNCH_FPS}
      width={LAUNCH_WIDTH}
      height={LAUNCH_HEIGHT}
    />
  </>
);
