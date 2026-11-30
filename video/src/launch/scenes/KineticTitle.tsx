import React from "react";
import { AbsoluteFill, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { F, S, SHADOW, T } from "../theme";
import { Eyebrow, WordReveal } from "../components/WordReveal";

/**
 * Scene 01 (0:00-0:08, 240f): Problem -> RepoScope hook with 5.69M -> 7.9k token compression visual.
 */
export const KineticTitle: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const isPhase2 = frame >= 120;
  const collapse = spring({
    frame: frame - 108,
    fps,
    config: { damping: 20, stiffness: 180, mass: 0.9 },
  });

  const badgePop = spring({
    frame: frame - 142,
    fps,
    config: { damping: 18, stiffness: 220, mass: 0.8 },
  });

  const barWidth = interpolate(collapse, [0, 1], [100, 14], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const cardEnter = spring({
    frame: frame - 12,
    fps,
    config: { damping: 18, stiffness: 220, mass: 0.8 },
  });

  return (
    <AbsoluteFill style={{ padding: `${S.padY}px ${S.padX}px`, boxSizing: "border-box" }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 56,
        }}
      >
        {/* Left copy block */}
        <div style={{ width: 660 }}>
          <Eyebrow delay={0}>REPOSCOPE · #BUILDHYBRIDAI 2026</Eyebrow>
          {!isPhase2 ? (
            <WordReveal
              text="Large codebases break AI context."
              startFrame={4}
              stagger={4}
              fontSize={68}
            />
          ) : (
            <WordReveal
              text="Meet RepoScope."
              startFrame={122}
              stagger={4}
              fontSize={74}
            />
          )}
          <div
            style={{
              fontFamily: F.ui,
              fontSize: 28,
              color: "#6B655B",
              lineHeight: 1.4,
              marginTop: 26,
              opacity: isPhase2 ? badgePop : cardEnter,
            }}
          >
            {!isPhase2
              ? "Sending full repos leaks code and overflows local models."
              : "Graph-compressed context on Gemini Nano. Zero uploads."}
          </div>
        </div>

        {/* Right motion graphic: 5.69M overflowing -> 7.9k compressed + 0 B uploaded */}
        <div
          style={{
            width: 1040,
            backgroundColor: T.surface,
            border: `1.5px solid ${T.hairline}`,
            borderRadius: 24,
            padding: 44,
            boxShadow: SHADOW.ambient,
            opacity: cardEnter,
            transform: `translateY(${(1 - cardEnter) * 18}px)`,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 28,
            }}
          >
            <span
              style={{
                fontFamily: F.mono,
                fontSize: 16,
                fontWeight: 600,
                letterSpacing: 3,
                color: T.muted,
              }}
            >
              AGENT CONTEXT BUDGET · 632 FILES
            </span>
            <span
              style={{
                fontFamily: F.mono,
                fontSize: 16,
                fontWeight: 600,
                color: isPhase2 ? T.success : T.coral,
                backgroundColor: isPhase2 ? "#EAF8EE" : T.coralSoft,
                border: `1px solid ${isPhase2 ? T.success : T.coral}`,
                borderRadius: 99,
                padding: "6px 16px",
              }}
            >
              {isPhase2 ? "99.9% LESS CONTEXT" : "CONTEXT OVERFLOW"}
            </span>
          </div>

          {/* Animated token counter */}
          <div style={{ display: "flex", alignItems: "baseline", gap: 20, marginBottom: 24 }}>
            <span
              style={{
                fontFamily: F.mono,
                fontSize: 104,
                fontWeight: 700,
                fontVariantNumeric: "tabular-nums",
                color: isPhase2 ? T.gold : T.coral,
                lineHeight: 1,
              }}
            >
              {collapse < 0.5 ? "5.69M" : "7.9k"}
            </span>
            <span style={{ fontFamily: F.ui, fontSize: 30, fontWeight: 500, color: "#6B655B" }}>
              tokens {collapse < 0.5 ? "raw repository" : "PageRank AST map"}
            </span>
          </div>

          {/* Context bar */}
          <div
            style={{
              width: "100%",
              height: 36,
              backgroundColor: T.subtle,
              border: `1.5px solid ${T.hairline}`,
              borderRadius: 12,
              padding: 4,
              boxSizing: "border-box",
              overflow: "hidden",
              marginBottom: 30,
            }}
          >
            <div
              style={{
                width: `${barWidth}%`,
                height: "100%",
                borderRadius: 8,
                backgroundColor: isPhase2 ? T.gold : T.coral,
              }}
            />
          </div>

          {/* Chips row */}
          <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
            <div
              style={{
                fontFamily: F.mono,
                fontSize: 20,
                fontWeight: 500,
                color: isPhase2 ? T.ink : T.coral,
                backgroundColor: T.subtle,
                border: `1.5px solid ${T.hairline}`,
                borderRadius: 10,
                padding: "12px 20px",
                boxShadow: SHADOW.chip,
              }}
            >
              {isPhase2 ? "0 B uploaded · Gemini Nano" : "Exposes API keys & IP"}
            </div>
            <div
              style={{
                fontFamily: F.mono,
                fontSize: 20,
                fontWeight: 500,
                color: T.ink2,
                backgroundColor: T.subtle,
                border: `1.5px solid ${T.hairline}`,
                borderRadius: 10,
                padding: "12px 20px",
                boxShadow: SHADOW.chip,
              }}
            >
              2,833 nodes · 5,027 edges
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
