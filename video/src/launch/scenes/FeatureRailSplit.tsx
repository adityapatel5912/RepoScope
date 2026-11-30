import React from "react";
import { AbsoluteFill, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { F, S, SHADOW, T } from "../theme";
import { S06_SEGMENTS } from "../timeline";
import { BrowserChrome } from "../components/BrowserChrome";
import { DetailCard, PortraitDrawerStage } from "../components/PortraitDrawerStage";
import { Eyebrow, WordReveal } from "../components/WordReveal";

const PORTRAIT_DETAILS: Record<string, { panelTitle: string; cards: DetailCard[] }> = {
  impact: {
    panelTitle: "WHAT-IF BLAST RADIUS · DEPTH 3",
    cards: [
      {
        eyebrow: "RISK ASSESSMENT",
        value: "CRITICAL · 10/10",
        sub: "59 impacted targets on backend/graph_builder.py",
        highlight: true,
      },
      {
        eyebrow: "SCORE BREAKDOWN",
        value: "228 PTS Total",
        sub: "25 Direct (x3) · 34 Transitive (x1.5) · 51 Test Gaps",
      },
      {
        eyebrow: "TEST VERIFICATION",
        value: "51 Unverified Paths",
        sub: "Pinpoints exact downstream test suites before merging",
      },
    ],
  },
  student: {
    panelTitle: "STUDENT TOPOLOGICAL CURRICULUM",
    cards: [
      {
        eyebrow: "DEPENDENCY ORDER",
        value: "Tarjan SCC DAG",
        sub: "256 components · 481 DAG edges condensed cleanly",
        highlight: true,
      },
      {
        eyebrow: "CHECKPOINT QUIZ",
        value: "Graph-Graded Proof",
        sub: "Validates architectural role of backend/ai_byok.py",
      },
      {
        eyebrow: "GUIDED MASTERY",
        value: "Verify with AST Graph",
        sub: "Layer-by-layer onboarding with Hybrid AI hints",
      },
    ],
  },
  security: {
    panelTitle: "6-ENGINE SECURITY SUITE",
    cards: [
      {
        eyebrow: "LOCAL DETERMINISTIC AUDIT",
        value: "59 Findings Flagged",
        sub: "11 Critical · 37 High · 8 Medium · 3 Low",
        highlight: true,
      },
      {
        eyebrow: "CROSS-FILE TAINT",
        value: "CWE-20 & CWE-798",
        sub: "Traces os.getenv() -> subprocess.run() + secrets (H >= 4.2)",
      },
      {
        eyebrow: "EXPORT & EXPLAIN",
        value: "SARIF + Hybrid Explain",
        sub: "10 Taint · 9 Secrets · 1 Injection · 15 Config · 24 Auth",
      },
    ],
  },
};

/**
 * Scene 06 (1:27-2:20, 1590f): Four engineering workflows with 3px coral rail indicator.
 * Seamlessly accommodates both landscape (MindMap) and portrait (Impact, Student, Security) clips.
 */
export const FeatureRailSplit: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const activeIdx = S06_SEGMENTS.findIndex(
    (seg) => frame >= seg.from && frame < seg.from + seg.durationInFrames
  );
  const currentIdx = activeIdx === -1 ? S06_SEGMENTS.length - 1 : activeIdx;

  return (
    <AbsoluteFill style={{ padding: `${S.padY}px ${S.padX}px`, boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", height: "100%", gap: S.gap }}>
        {/* Left column: 620px */}
        <div style={{ width: S.leftW, flexShrink: 0 }}>
          <Eyebrow delay={0}>ENGINEERING WORKFLOWS</Eyebrow>
          <WordReveal text="Built for real engineering workflows." startFrame={2} stagger={3} />

          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 36 }}>
            {S06_SEGMENTS.map((seg, idx) => {
              const active = idx === currentIdx;
              const enter = spring({
                frame: frame - (12 + idx * 8),
                fps,
                config: { damping: 20, stiffness: 220, mass: 0.8 },
              });
              return (
                <div
                  key={seg.key}
                  style={{
                    position: "relative",
                    backgroundColor: active ? T.surface : T.subtle,
                    border: `1.5px solid ${active ? T.ink : T.hairline}`,
                    borderRadius: 16,
                    padding: "20px 24px 20px 28px",
                    boxShadow: active ? SHADOW.ambient : undefined,
                    opacity: enter * (active ? 1 : 0.62),
                    overflow: "hidden",
                  }}
                >
                  {/* 3px coral active indicator (§3 Scene 06) */}
                  {active ? (
                    <div
                      style={{
                        position: "absolute",
                        left: 0,
                        top: 0,
                        bottom: 0,
                        width: 4,
                        backgroundColor: T.coral,
                      }}
                    />
                  ) : null}
                  <div
                    style={{
                      fontFamily: F.ui,
                      fontSize: 26,
                      fontWeight: 600,
                      color: active ? T.ink : T.ink2,
                    }}
                  >
                    {seg.label}
                  </div>
                  <div
                    style={{
                      fontFamily: F.mono,
                      fontSize: 18,
                      color: active ? T.coral : T.muted,
                      marginTop: 6,
                    }}
                  >
                    {seg.tag}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right stage: 1100px */}
        <div style={{ width: S.rightW, display: "flex", alignItems: "center", justifyContent: "center" }}>
          {S06_SEGMENTS.map((seg) => (
            <Sequence key={seg.key} from={seg.from} durationInFrames={seg.durationInFrames} layout="none">
              {seg.kind === "landscape" ? (
                <BrowserChrome
                  src={seg.src}
                  srcWidth={seg.width}
                  srcHeight={seg.height}
                  url="127.0.0.1:5173 · Mind Map"
                  statusTag="5 ARCHITECTURAL PILLARS"
                  statusCoral
                  playbackRate={seg.rate}
                  chips={[
                    { label: "Backend & Core: 229 files", accent: "coral" },
                    { label: "Frontend & UI: 97 files", accent: "ink" },
                    { label: "Tests: 121 · Docs: 163", accent: "ink" },
                  ]}
                />
              ) : (
                <PortraitDrawerStage
                  src={seg.src}
                  srcWidth={seg.width}
                  srcHeight={seg.height}
                  panelTitle={PORTRAIT_DETAILS[seg.key].panelTitle}
                  playbackRate={seg.rate}
                  cards={PORTRAIT_DETAILS[seg.key].cards}
                />
              )}
            </Sequence>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
