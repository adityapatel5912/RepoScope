import React from "react";
import { AbsoluteFill, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { F, S, SHADOW, T } from "../theme";
import { Eyebrow, WordReveal } from "../components/WordReveal";

const PILLS = [
  { text: "repo-scope-nu.vercel.app", accent: true },
  { text: "github.com/adityapatel5912/RepoScope-HybridAI", accent: false },
  { text: "#BuildHybridAI 2026", accent: false },
];

/**
 * Scene 08 (2:44-2:56, 360f): Outro CTA with RepoScope mark + three pills only (no QR codes).
 */
export const OutroCTA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const logoPop = spring({
    frame: frame - 4,
    fps,
    config: { damping: 18, stiffness: 220, mass: 0.8 },
  });

  const pillPop = spring({
    frame: frame - 36,
    fps,
    config: { damping: 18, stiffness: 200, mass: 0.8 },
  });

  return (
    <AbsoluteFill style={{ padding: `${S.padY}px ${S.padX}px`, boxSizing: "border-box" }}>
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          textAlign: "center",
        }}
      >
        {/* Brand mark + wordmark */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 24,
            marginBottom: 42,
            opacity: logoPop,
            transform: `scale(${0.92 + 0.08 * logoPop})`,
          }}
        >
          <svg width={88} height={88} viewBox="0 0 64 64">
            <circle cx="32" cy="32" r="29" fill={T.surface} stroke={T.hairline} strokeWidth="2.5" />
            <circle
              cx="32"
              cy="32"
              r="29"
              fill="none"
              stroke={T.coral}
              strokeWidth="3"
              strokeDasharray="42 140"
              strokeLinecap="round"
            />
            <line x1="32" y1="21" x2="21" y2="41" stroke={T.ink} strokeWidth="2.6" strokeLinecap="round" />
            <line x1="32" y1="21" x2="43" y2="41" stroke={T.ink} strokeWidth="2.6" strokeLinecap="round" />
            <line x1="21" y1="41" x2="43" y2="41" stroke={T.ink} strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="32" cy="21" r="5" fill={T.coral} />
            <circle cx="21" cy="41" r="4" fill={T.ink} />
            <circle cx="43" cy="41" r="4" fill={T.ink} />
          </svg>
          <div style={{ textAlign: "left" }}>
            <div
              style={{
                fontFamily: F.ui,
                fontSize: 54,
                fontWeight: 700,
                letterSpacing: "-0.03em",
                color: T.ink,
                lineHeight: 1,
              }}
            >
              RepoScope
            </div>
            <div
              style={{
                fontFamily: F.mono,
                fontSize: 16,
                fontWeight: 600,
                letterSpacing: 3.5,
                color: T.coral,
                marginTop: 8,
              }}
            >
              HYBRID REPO INTELLIGENCE
            </div>
          </div>
        </div>

        <Eyebrow delay={10}>APACHE-2.0 · OPEN SOURCE</Eyebrow>
        <div style={{ maxWidth: 1120 }}>
          <WordReveal
            text="Understand any codebase. Hybrid by default."
            startFrame={12}
            stagger={3}
            fontSize={70}
            align="center"
          />
        </div>

        {/* Three pills only (SPEC_v1_1.md §3 Scene 08) */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "center",
            gap: 20,
            marginTop: 52,
            opacity: pillPop,
            transform: `translateY(${(1 - pillPop) * 16}px)`,
          }}
        >
          {PILLS.map((pill) => (
            <div
              key={pill.text}
              style={{
                fontFamily: F.mono,
                fontSize: 22,
                fontWeight: 500,
                color: pill.accent ? T.surface : T.ink,
                backgroundColor: pill.accent ? T.coral : T.surface,
                border: `1.5px solid ${pill.accent ? T.coral : T.hairline}`,
                borderRadius: 12,
                padding: "16px 28px",
                boxShadow: SHADOW.chip,
              }}
            >
              {pill.text}
            </div>
          ))}
        </div>
      </div>
    </AbsoluteFill>
  );
};
