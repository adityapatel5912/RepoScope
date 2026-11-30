import React from "react";
import { AbsoluteFill, Sequence, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { F, S, SHADOW, T } from "../theme";
import { S02_SPLIT_FRAMES } from "../timeline";
import { BrowserChrome } from "../components/BrowserChrome";
import { Eyebrow, Subline, WordReveal } from "../components/WordReveal";

/**
 * Scene 02 (0:08-0:34, 780f): Live Repository (GithubRepo 1728x864 -> RepoGraph 1396x730).
 */
export const RepoDiscoveryStage: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const isGraph = frame >= S02_SPLIT_FRAMES;

  const cards = [
    {
      num: "01",
      title: "GitHub Repository",
      tag: "Python · TypeScript · CLI · MCP",
      active: !isGraph,
    },
    {
      num: "02",
      title: "Live AST Architecture",
      tag: "Folder inspector & rank tiers",
      active: isGraph,
    },
  ];

  return (
    <AbsoluteFill style={{ padding: `${S.padY}px ${S.padX}px`, boxSizing: "border-box" }}>
      <div style={{ display: "flex", alignItems: "center", height: "100%", gap: S.gap }}>
        {/* Left column: 620px */}
        <div style={{ width: S.leftW, flexShrink: 0 }}>
          <Eyebrow delay={0}>LIVE REPOSITORY</Eyebrow>
          <WordReveal text="Any GitHub repo. Mapped in seconds." startFrame={2} stagger={3} />
          <Subline delay={16}>632 files · 2,833 nodes · 5,027 edges</Subline>

          <div style={{ display: "flex", flexDirection: "column", gap: 18, marginTop: 36 }}>
            {cards.map((c, idx) => {
              const p = spring({
                frame: frame - (20 + idx * 10),
                fps,
                config: { damping: 20, stiffness: 220, mass: 0.8 },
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
        <div style={{ width: S.rightW, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Sequence from={0} durationInFrames={S02_SPLIT_FRAMES} layout="none">
            <BrowserChrome
              src="clips/GithubRepo.mp4"
              srcWidth={1728}
              srcHeight={864}
              url="github.com/adityapatel5912/RepoScope-HybridAI"
              statusTag="SOURCE REPO"
              playbackRate={1.04}
              backdropColor="#0D1117"
              chips={[
                { label: "632 files", accent: "coral" },
                { label: "Python 59.5% · TypeScript 38.3%", accent: "ink" },
                { label: "Apache-2.0", accent: "ink" },
              ]}
            />
          </Sequence>
          <Sequence from={S02_SPLIT_FRAMES} durationInFrames={780 - S02_SPLIT_FRAMES} layout="none">
            <BrowserChrome
              src="clips/RepoGraph.mp4"
              srcWidth={1396}
              srcHeight={730}
              url="127.0.0.1:5173 · Architecture Graph"
              statusTag="AST GRAPH"
              statusCoral
              playbackRate={0.98}
              chips={[
                { label: "2,833 nodes", accent: "coral" },
                { label: "5,027 edges", accent: "ink" },
                { label: "PageRank ranks 1-6", accent: "ink" },
              ]}
            />
          </Sequence>
        </div>
      </div>
    </AbsoluteFill>
  );
};
