import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { F, S, SHADOW, T } from "../theme";
import { Eyebrow, WordReveal } from "../components/WordReveal";

type MetricCard = {
  target?: number;
  decimals?: number;
  suffix?: string;
  staticText?: string;
  label: string;
  sub: string;
};

const METRICS: MetricCard[] = [
  {
    target: 99.97,
    decimals: 2,
    suffix: "%",
    label: "AST compressed locally",
    sub: "Verified on-device telemetry",
  },
  {
    staticText: "0 B",
    label: "Uploaded locally",
    sub: "Chrome Gemini Nano mode",
  },
  {
    target: 591,
    decimals: 0,
    label: "pytest suite",
    sub: "Backend & AST test coverage",
  },
  {
    target: 37,
    decimals: 0,
    label: "Playwright E2E",
    sub: "Full browser workflows",
  },
  {
    target: 20,
    decimals: 0,
    label: "VS Code extension",
    sub: "Editor tests passing",
  },
  {
    staticText: "7.9k",
    label: "Tokens from 5.69M",
    sub: "99.9% less agent context",
  },
];

/**
 * Scene 07 (2:20-2:44, 720f): Verified Metrics Grid (SPEC_v1_1.md §3 Scene 07).
 * Only verified numbers — zero latency figures, zero 43.2 ms.
 */
export const MetricBurst: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  return (
    <AbsoluteFill style={{ padding: `${S.padY}px ${S.padX}px`, boxSizing: "border-box" }}>
      <div style={{ display: "flex", flexDirection: "column", height: "100%", justifyContent: "center" }}>
        <div style={{ marginBottom: 42 }}>
          <Eyebrow delay={0}>VERIFIED BENCHMARKS</Eyebrow>
          <WordReveal text="Engineered for speed and precision." startFrame={2} stagger={3} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 28 }}>
          {METRICS.map((m, idx) => {
            const p = spring({
              frame: frame - (15 + idx * 15),
              fps,
              config: { damping: 18, stiffness: 200, mass: 0.85 },
            });

            let displayVal = m.staticText ?? "";
            if (m.target !== undefined) {
              const cur = m.target * Math.min(1, p);
              displayVal = `${m.decimals ? cur.toFixed(m.decimals) : Math.round(cur)}${m.suffix ?? ""}`;
            }

            return (
              <div
                key={m.label}
                style={{
                  backgroundColor: T.surface,
                  border: `1.5px solid ${T.hairline}`,
                  borderRadius: 22,
                  padding: "36px 34px",
                  boxShadow: SHADOW.ambient,
                  opacity: p,
                  transform: `translateY(${(1 - p) * 18}px)`,
                }}
              >
                <div
                  style={{
                    fontFamily: F.mono,
                    fontSize: 88,
                    fontWeight: 700,
                    fontVariantNumeric: "tabular-nums",
                    color: T.gold,
                    lineHeight: 1,
                    letterSpacing: "-0.03em",
                  }}
                >
                  {displayVal}
                </div>
                <div
                  style={{
                    fontFamily: F.ui,
                    fontSize: 26,
                    fontWeight: 600,
                    color: T.ink,
                    marginTop: 18,
                  }}
                >
                  {m.label}
                </div>
                <div
                  style={{
                    fontFamily: F.mono,
                    fontSize: 18,
                    color: T.muted,
                    marginTop: 8,
                  }}
                >
                  {m.sub}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};
