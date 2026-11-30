import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { F, SHADOW, T } from "../theme";

/**
 * Gold SVG flow diagram (SPEC_v1_1.md §3 Scene 03):
 * Raw Repo -> Tree-sitter WASM + PageRank -> Firebase AI Logic Router -> Gemini Nano / Cloud.
 * Tracks draw via strokeDashoffset and gold (#C5A059) pulses travel into the router pill.
 */
export const GoldFlow: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const draw1 = spring({ frame: frame - 8, fps, config: { damping: 22, stiffness: 140 } });
  const draw2 = spring({ frame: frame - 24, fps, config: { damping: 22, stiffness: 140 } });
  const draw3 = spring({ frame: frame - 42, fps, config: { damping: 22, stiffness: 140 } });

  const pulseCycle = ((frame % 90) / 90);

  const boxStyle = (active: boolean): React.CSSProperties => ({
    backgroundColor: T.surface,
    border: `1.5px solid ${active ? T.coral : T.hairline}`,
    borderRadius: 18,
    padding: "22px 26px",
    boxShadow: SHADOW.ambient,
  });

  return (
    <div
      style={{
        width: 1100,
        height: 760,
        backgroundColor: T.surface,
        border: `1.5px solid ${T.hairline}`,
        borderRadius: 24,
        boxShadow: SHADOW.ambient,
        position: "relative",
        overflow: "hidden",
        padding: 40,
        boxSizing: "border-box",
      }}
    >
      {/* Top Pipeline Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 24,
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
          HYBRID EXECUTION PIPELINE
        </span>
        <span
          style={{
            fontFamily: F.mono,
            fontSize: 16,
            fontWeight: 600,
            color: T.coral,
            backgroundColor: T.coralSoft,
            border: `1px solid ${T.coral}`,
            borderRadius: 99,
            padding: "6px 14px",
          }}
        >
          99.97% AST COMPRESSED
        </span>
      </div>

      {/* Gold SVG connectors */}
      <svg
        width={1020}
        height={620}
        viewBox="0 0 1020 620"
        style={{ position: "absolute", left: 40, top: 96, pointerEvents: "none" }}
      >
        {/* Track 1: Raw Repo -> Tree-sitter + PageRank */}
        <path
          d="M 270 110 L 365 110"
          fill="none"
          stroke={T.gold}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeDasharray={100}
          strokeDashoffset={(1 - draw1) * 100}
        />
        {/* Track 2: Tree-sitter -> Router */}
        <path
          d="M 655 110 L 745 110 C 780 110 780 230 680 265 L 510 265"
          fill="none"
          stroke={T.gold}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeDasharray={460}
          strokeDashoffset={(1 - draw2) * 460}
        />
        {/* Track 3a: Router -> Gemini Nano (On-Device) */}
        <path
          d="M 410 345 L 250 435"
          fill="none"
          stroke={T.gold}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeDasharray={220}
          strokeDashoffset={(1 - draw3) * 220}
        />
        {/* Track 3b: Router -> Cloud Fallback */}
        <path
          d="M 610 345 L 770 435"
          fill="none"
          stroke={T.coral}
          strokeWidth={3.5}
          strokeLinecap="round"
          strokeDasharray={220}
          strokeDashoffset={(1 - draw3) * 220}
        />

        {/* Animated Gold Pulses */}
        <circle
          cx={270 + pulseCycle * 95}
          cy={110}
          r={6}
          fill={T.gold}
          opacity={draw1 > 0.9 ? 1 : 0}
        />
        <circle
          cx={410 - pulseCycle * 160}
          cy={345 + pulseCycle * 90}
          r={6}
          fill={T.gold}
          opacity={draw3 > 0.9 ? 1 : 0}
        />
        <circle
          cx={610 + pulseCycle * 160}
          cy={345 + pulseCycle * 90}
          r={6}
          fill={T.coral}
          opacity={draw3 > 0.9 ? 1 : 0}
        />
      </svg>

      {/* Node 1: Raw Repo */}
      <div
        style={{
          ...boxStyle(false),
          position: "absolute",
          left: 36,
          top: 136,
          width: 280,
          backgroundColor: T.subtle,
        }}
      >
        <div style={{ fontFamily: F.mono, fontSize: 14, color: T.muted, letterSpacing: 2 }}>
          01 SOURCE
        </div>
        <div style={{ fontFamily: F.ui, fontSize: 25, fontWeight: 600, color: T.ink, marginTop: 6 }}>
          Raw Repository
        </div>
        <div style={{ fontFamily: F.mono, fontSize: 16, color: T.coral, marginTop: 8, whiteSpace: "nowrap" }}>
          632 files · 5.69M tok
        </div>
      </div>

      {/* Node 2: Tree-sitter WASM + PageRank */}
      <div
        style={{
          ...boxStyle(draw1 > 0.6),
          position: "absolute",
          left: 405,
          top: 124,
          width: 310,
        }}
      >
        <div style={{ fontFamily: F.mono, fontSize: 14, color: T.coral, letterSpacing: 2 }}>
          02 LOCAL GRAPH
        </div>
        <div style={{ fontFamily: F.ui, fontSize: 25, fontWeight: 600, color: T.ink, marginTop: 6 }}>
          Tree-sitter + PageRank
        </div>
        <div style={{ fontFamily: F.mono, fontSize: 16, color: T.muted, marginTop: 8, whiteSpace: "nowrap" }}>
          2,833 nodes → 7.9k tokens
        </div>
      </div>

      {/* Node 3: Firebase AI Logic Router */}
      <div
        style={{
          ...boxStyle(true),
          position: "absolute",
          left: 295,
          top: 318,
          width: 510,
          textAlign: "center",
          backgroundColor: T.subtle,
        }}
      >
        <div style={{ fontFamily: F.mono, fontSize: 15, fontWeight: 600, color: T.coral, letterSpacing: 2.5 }}>
          03 HYBRID DECISION ROUTER
        </div>
        <div style={{ fontFamily: F.ui, fontSize: 28, fontWeight: 700, color: T.ink, marginTop: 6 }}>
          Firebase AI Logic Router
        </div>
        <div style={{ fontFamily: F.mono, fontSize: 16, color: T.ink2, marginTop: 8, whiteSpace: "nowrap" }}>
          Privacy-first · App Check · Remote Config
        </div>
      </div>

      {/* Node 4a: Gemini Nano */}
      <div
        style={{
          ...boxStyle(draw3 > 0.7),
          position: "absolute",
          left: 52,
          top: 526,
          width: 446,
        }}
      >
        <div style={{ fontFamily: F.mono, fontSize: 15, fontWeight: 600, color: T.success, letterSpacing: 2 }}>
          PRIMARY · ON-DEVICE
        </div>
        <div style={{ fontFamily: F.ui, fontSize: 26, fontWeight: 700, color: T.ink, marginTop: 6 }}>
          Chrome Gemini Nano
        </div>
        <div style={{ fontFamily: F.mono, fontSize: 16, color: T.ink2, marginTop: 8, whiteSpace: "nowrap" }}>
          0 B uploaded · 100% AST verified
        </div>
      </div>

      {/* Node 4b: Cloud Fallback */}
      <div
        style={{
          ...boxStyle(draw3 > 0.7),
          position: "absolute",
          left: 602,
          top: 526,
          width: 446,
        }}
      >
        <div style={{ fontFamily: F.mono, fontSize: 15, fontWeight: 600, color: T.coral, letterSpacing: 2 }}>
          FALLBACK · CLOUD
        </div>
        <div style={{ fontFamily: F.ui, fontSize: 26, fontWeight: 700, color: T.ink, marginTop: 6 }}>
          gemini-3.5-flash-lite
        </div>
        <div style={{ fontFamily: F.mono, fontSize: 16, color: T.ink2, marginTop: 8, whiteSpace: "nowrap" }}>
          10,207 B AST slice · App Check quota
        </div>
      </div>
    </div>
  );
};
