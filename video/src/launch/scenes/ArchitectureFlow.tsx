import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { F, S, SHADOW, T } from "../theme";
import { GoldFlow } from "../components/GoldFlow";
import { Eyebrow, Subline, WordReveal } from "../components/WordReveal";

/**
 * Scene 03 (0:34-0:49, 450f): Hybrid Architecture Flow with gold SVG connectors.
 */
export const ArchitectureFlow: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const statPop = spring({
    frame: frame - 24,
    fps,
    config: { damping: 20, stiffness: 220, mass: 0.8 },
  });

  return (
    <AbsoluteFill style={{ padding: `${S.padY}px ${S.padX}px`, boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", height: "100%", gap: S.gap }}>
        <div style={{ width: S.leftW, flexShrink: 0 }}>
          <Eyebrow delay={0}>ARCHITECTURE</Eyebrow>
          <WordReveal text="Why local AI actually works here." startFrame={2} stagger={3} />
          <Subline delay={16}>Deterministic AST compression before inference.</Subline>

          <div
            style={{
              marginTop: 34,
              backgroundColor: T.surface,
              border: `1.5px solid ${T.hairline}`,
              borderRadius: 18,
              padding: 28,
              boxShadow: SHADOW.ambient,
              opacity: statPop,
              transform: `translateY(${(1 - statPop) * 14}px)`,
            }}
          >
            <div style={{ fontFamily: F.mono, fontSize: 16, fontWeight: 600, color: T.coral, letterSpacing: 2.5 }}>
              VERIFIED COMPRESSION
            </div>
            <div style={{ fontFamily: F.mono, fontSize: 38, fontWeight: 700, color: T.ink, marginTop: 10 }}>
              5.69M → 7.9k tokens
            </div>
            <div style={{ fontFamily: F.ui, fontSize: 22, color: "#6B655B", marginTop: 8 }}>
              Ranked slices keep Nano accurate offline.
            </div>
          </div>
        </div>

        <div style={{ width: S.rightW }}>
          <GoldFlow />
        </div>
      </div>
    </AbsoluteFill>
  );
};
