import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { F, S, SHADOW, T } from "../theme";
import { BrowserChrome } from "../components/BrowserChrome";
import { Eyebrow, Subline, WordReveal } from "../components/WordReveal";

const STEPS = [
  { num: "01", title: "Parse AST locally", tag: "Tree-sitter · 632 files" },
  { num: "02", title: "Compress graph", tag: "5.69M → 7.9k tokens" },
  { num: "03", title: "Run Gemini Nano", tag: "0 cloud LLM calls" },
];

/**
 * Scene 04 (0:49-1:04, 450f): On-Device Gemini Nano (nano_local.mp4 1920x1080).
 */
export const StepChecklistSplit: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Highlight steps sequentially across the scene
  const activeIdx = frame < 90 ? 0 : frame < 195 ? 1 : 2;

  return (
    <AbsoluteFill style={{ padding: `${S.padY}px ${S.padX}px`, boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", height: "100%", gap: S.gap }}>
        <div style={{ width: S.leftW, flexShrink: 0 }}>
          <Eyebrow delay={0}>ON-DEVICE GEMINI NANO</Eyebrow>
          <WordReveal text="Private. Instant. On-device." startFrame={2} stagger={3} />
          <Subline delay={16}>Local answers with AST-verified line citations.</Subline>

          <div style={{ display: "flex", flexDirection: "column", gap: 16, marginTop: 32 }}>
            {STEPS.map((st, idx) => {
              const enter = spring({
                frame: frame - (15 + idx * 15),
                fps,
                config: { damping: 18, stiffness: 220, mass: 0.8 },
              });
              const active = idx <= activeIdx;
              return (
                <div
                  key={st.num}
                  style={{
                    backgroundColor: T.surface,
                    border: `1.5px solid ${idx === activeIdx ? T.coral : T.hairline}`,
                    borderRadius: 16,
                    padding: "20px 24px",
                    boxShadow: idx === activeIdx ? SHADOW.ambient : undefined,
                    opacity: enter * (active ? 1 : 0.7),
                    transform: `translateY(${(1 - enter) * 12}px)`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "baseline", gap: 14 }}>
                    <span style={{ fontFamily: F.mono, fontSize: 24, fontWeight: 700, color: T.coral }}>
                      {st.num}
                    </span>
                    <span style={{ fontFamily: F.ui, fontSize: 26, fontWeight: 600, color: T.ink }}>
                      {st.title}
                    </span>
                  </div>
                  <div
                    style={{
                      fontFamily: F.mono,
                      fontSize: 19,
                      color: T.muted,
                      marginTop: 6,
                      paddingLeft: 44,
                    }}
                  >
                    {st.tag}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div style={{ width: S.rightW, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <BrowserChrome
            src="clips/nano_local.mp4"
            srcWidth={1920}
            srcHeight={1080}
            url="127.0.0.1:5173 · On-Device Only"
            statusTag="ON-DEVICE · 0 B UPLOADED"
            statusCoral
            playbackRate={0.46}
            chips={[
              { label: "ON-DEVICE (Gemini Nano)", accent: "green" },
              { label: "0 B uploaded", accent: "ink" },
              { label: "100% VERIFIED citation", accent: "coral" },
            ]}
          />
        </div>
      </div>
    </AbsoluteFill>
  );
};
