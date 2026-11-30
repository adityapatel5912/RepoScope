import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { T } from "../theme";

/**
 * Editorial cream paper backdrop (#F3EEE3) with subtle warm dot-grid and
 * two faint radial glows <= 8% opacity (SPEC_v1_1.md §1, §8.3).
 */
export const Backdrop: React.FC = () => {
  const frame = useCurrentFrame();
  // Ambient drift is the only allowed linear motion (§8.5)
  const driftX = (frame / 120) * 6;
  const driftY = (frame / 120) * 4;

  return (
    <AbsoluteFill style={{ backgroundColor: T.canvas, overflow: "hidden" }}>
      <div
        style={{
          position: "absolute",
          inset: -40,
          backgroundImage: "radial-gradient(#DCD4C4 1.2px, transparent 1.2px)",
          backgroundSize: "28px 28px",
          backgroundPosition: `${driftX}px ${driftY}px`,
          opacity: 0.45,
        }}
      />
      <div
        style={{
          position: "absolute",
          inset: 0,
          background:
            "radial-gradient(circle at 14% 18%, rgba(240,80,60,0.06), transparent 52%), radial-gradient(circle at 84% 82%, rgba(197,160,89,0.07), transparent 55%)",
        }}
      />
    </AbsoluteFill>
  );
};
