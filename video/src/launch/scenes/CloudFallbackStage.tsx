import React from "react";
import { AbsoluteFill, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { F, S, SHADOW, T } from "../theme";
import { S05_SPLIT_FRAMES } from "../timeline";
import { BrowserChrome } from "../components/BrowserChrome";
import { Eyebrow, Subline, WordReveal } from "../components/WordReveal";

/**
 * Scene 05 (1:04-1:27, 690f): Firebase AI Logic Cloud Fallback.
 * Combines wide drawer recordings (Cloud_Fallback + Cloud_Fallback_Hover, 1452x550)
 * with Firebase AI Logic guard/telemetry cards below to fill the 1100px stage cleanly.
 */
export const CloudFallbackStage: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isHover = frame >= S05_SPLIT_FRAMES;

  const leftCards = [
    {
      num: "01",
      title: "Complex Query Routing",
      tag: "App Check · per-visitor quota",
      active: !isHover,
    },
    {
      num: "02",
      title: "AST-Verified Citations",
      tag: "Hover code proof + telemetry",
      active: isHover,
    },
  ];

  const telemetryCards = [
    {
      eyebrow: "FIREBASE AI LOGIC",
      value: "gemini-3.5-flash-lite",
      sub: "App Check + Remote Config",
      highlight: false,
    },
    {
      eyebrow: "COMPRESSED PAYLOAD",
      value: "10,207 B sent",
      sub: "99.94% AST compressed",
      highlight: true,
    },
    {
      eyebrow: "LINE VERIFICATION",
      value: "AST Guarded",
      sub: "backend/mcp_server/server.py",
      highlight: false,
    },
  ];

  return (
    <AbsoluteFill style={{ padding: `${S.padY}px ${S.padX}px`, boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", height: "100%", gap: S.gap }}>
        {/* Left column: 620px */}
        <div style={{ width: S.leftW, flexShrink: 0 }}>
          <Eyebrow delay={0}>FIREBASE AI LOGIC</Eyebrow>
          <WordReveal text="Complex query? Seamless cloud fallback." startFrame={2} stagger={3} />
          <Subline delay={16}>App Check · Remote Config · per-visitor quota</Subline>

          <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 32 }}>
            {leftCards.map((c, idx) => {
              const p = spring({
                frame: frame - (18 + idx * 10),
                fps,
                config: { damping: 18, stiffness: 220, mass: 0.8 },
              });
              return (
                <div
                  key={c.num}
                  style={{
                    backgroundColor: T.surface,
                    border: `1.5px solid ${c.active ? T.coral : T.hairline}`,
                    borderRadius: 16,
                    padding: 24,
                    boxShadow: c.active ? SHADOW.ambient : undefined,
                    opacity: p * (c.active ? 1 : 0.65),
                    transform: `translateY(${(1 - p) * 12}px)`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
                    <span
                      style={{
                        fontFamily: F.mono,
                        fontSize: 22,
                        fontWeight: 700,
                        color: c.active ? T.coral : T.muted,
                      }}
                    >
                      {c.num}
                    </span>
                    <span style={{ fontFamily: F.ui, fontSize: 26, fontWeight: 600, color: T.ink }}>
                      {c.title}
                    </span>
                  </div>
                  <div
                    style={{
                      fontFamily: F.mono,
                      fontSize: 19,
                      color: T.muted,
                      marginTop: 8,
                      paddingLeft: 40,
                    }}
                  >
                    {c.tag}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right stage: 1100px */}
        <div
          style={{
            width: S.rightW,
            display: "flex",
            flexDirection: "column",
            justifyContent: "center",
            gap: 26,
          }}
        >
          <Sequence from={0} durationInFrames={S05_SPLIT_FRAMES} layout="none">
            <BrowserChrome
              src="clips/Cloud_Fallback.mp4"
              srcWidth={1452}
              srcHeight={550}
              url="127.0.0.1:5173 · AI Assistant (Cloud Fallback)"
              statusTag="FIREBASE AI LOGIC"
              statusCoral
              playbackRate={0.92}
            />
          </Sequence>
          <Sequence from={S05_SPLIT_FRAMES} durationInFrames={690 - S05_SPLIT_FRAMES} layout="none">
            <BrowserChrome
              src="clips/Cloud_Fallback_Hover.mp4"
              srcWidth={1452}
              srcHeight={550}
              url="127.0.0.1:5173 · Citation Verification & Telemetry"
              statusTag="CLOUD · 10,207 B SENT"
              statusCoral
              playbackRate={0.82}
            />
          </Sequence>

          {/* Paired telemetry cards below the 1452x550 drawer */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 20 }}>
            {telemetryCards.map((tc, i) => {
              const cp = spring({
                frame: frame - (20 + i * 8),
                fps,
                config: { damping: 18, stiffness: 220, mass: 0.8 },
              });
              return (
                <div
                  key={tc.eyebrow}
                  style={{
                    backgroundColor: T.surface,
                    border: `1.5px solid ${tc.highlight ? T.coral : T.hairline}`,
                    borderRadius: 18,
                    padding: 24,
                    boxShadow: SHADOW.ambient,
                    opacity: cp,
                    transform: `translateY(${(1 - cp) * 14}px)`,
                  }}
                >
                  <div
                    style={{
                      fontFamily: F.mono,
                      fontSize: 14,
                      fontWeight: 600,
                      letterSpacing: 2,
                      color: tc.highlight ? T.coral : T.muted,
                    }}
                  >
                    {tc.eyebrow}
                  </div>
                  <div
                    style={{
                      fontFamily: F.ui,
                      fontSize: 25,
                      fontWeight: 700,
                      color: T.ink,
                      marginTop: 10,
                    }}
                  >
                    {tc.value}
                  </div>
                  <div
                    style={{
                      fontFamily: F.mono,
                      fontSize: 17,
                      color: T.muted,
                      marginTop: 8,
                    }}
                  >
                    {tc.sub}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
