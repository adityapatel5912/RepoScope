import React from "react";
import { AbsoluteFill, interpolate, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import "./fonts";
import { T } from "./theme";
import { LAUNCH_SCENES, LaunchSceneId, sceneBox } from "./timeline";
import { Backdrop } from "./components/Backdrop";
import { SfxTrack } from "./audio/SfxTrack";
import { KineticTitle } from "./scenes/KineticTitle";
import { RepoDiscoveryStage } from "./scenes/RepoDiscoveryStage";
import { ArchitectureFlow } from "./scenes/ArchitectureFlow";
import { StepChecklistSplit } from "./scenes/StepChecklistSplit";
import { CloudFallbackStage } from "./scenes/CloudFallbackStage";
import { FeatureRailSplit } from "./scenes/FeatureRailSplit";
import { MetricBurst } from "./scenes/MetricBurst";
import { OutroCTA } from "./scenes/OutroCTA";

const SceneTransition: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const fadeIn = interpolate(frame, [0, 8], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const fadeOut = interpolate(
    frame,
    [durationInFrames - 8, durationInFrames],
    [1, 0],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" }
  );
  return <AbsoluteFill style={{ opacity: Math.min(fadeIn, fadeOut) }}>{children}</AbsoluteFill>;
};

const renderScene = (id: LaunchSceneId) => {
  switch (id) {
    case "s01":
      return <KineticTitle />;
    case "s02":
      return <RepoDiscoveryStage />;
    case "s03":
      return <ArchitectureFlow />;
    case "s04":
      return <StepChecklistSplit />;
    case "s05":
      return <CloudFallbackStage />;
    case "s06":
      return <FeatureRailSplit />;
    case "s07":
      return <MetricBurst />;
    case "s08":
      return <OutroCTA />;
  }
};

export const RepoScopeLaunch: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: T.canvas }}>
    <Backdrop />
    <SfxTrack />
    {LAUNCH_SCENES.map((sc) => {
      const box = sceneBox(sc.id);
      return (
        <Sequence key={sc.id} from={box.from} durationInFrames={box.durationInFrames} name={sc.name}>
          <SceneTransition>{renderScene(sc.id)}</SceneTransition>
        </Sequence>
      );
    })}
  </AbsoluteFill>
);
