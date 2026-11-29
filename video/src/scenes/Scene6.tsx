import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT, MONO, clamp01, ease } from "../theme";
import { Backdrop, Reveal, Dot } from "../components/ui";
import { Logomark, Metric, UrlPill } from "../components/brand";

const CountUp: React.FC<{ frame: number; fps: number; at: number; to: number; dur?: number }> = ({
  frame,
  fps,
  at: start,
  to,
  dur = 1.1,
}) => {
  const p = ease.outExpo(clamp01((frame / fps - start) / dur));
  return <>{Math.round(to * p).toLocaleString("en-US")}</>;
};

export const Scene6: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  return (
    <AbsoluteFill>
      <Backdrop frame={frame} fps={fps} accent={C.emerald} />

      <div style={{ position: "absolute", left: 0, right: 0, top: 150, textAlign: "center" }}>
        <Reveal frame={frame} fps={fps} at={0.15} y={18}>
          <div style={{ display: "flex", justifyContent: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 26 }}>
              <Logomark size={96} />
              <div style={{ textAlign: "left" }}>
                <div
                  style={{
                    fontFamily: FONT,
                    fontSize: 92,
                    fontWeight: 700,
                    letterSpacing: -2.6,
                    color: C.ink,
                    lineHeight: 1,
                  }}
                >
                  RepoScope
                </div>
                <div
                  style={{
                    fontFamily: FONT,
                    fontSize: 24,
                    fontWeight: 600,
                    letterSpacing: 5.4,
                    color: C.faint,
                    textTransform: "uppercase",
                    marginTop: 12,
                  }}
                >
                  Repo intelligence
                </div>
              </div>
            </div>
          </div>
        </Reveal>

        <Reveal frame={frame} fps={fps} at={0.7} y={22}>
          <div
            style={{
              fontFamily: FONT,
              fontSize: 58,
              fontWeight: 700,
              letterSpacing: -1.4,
              color: C.inkSoft,
              marginTop: 54,
            }}
          >
            Verified. Open source. Running locally.
          </div>
        </Reveal>
      </div>

      {/* metrics */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 610,
          display: "flex",
          justifyContent: "center",
          gap: 26,
        }}
      >
        <Reveal frame={frame} fps={fps} at={2.2} y={26}>
          <Metric
            value={`${Math.round(591 * ease.outExpo(clamp01((t - 2.2) / 1.1)))}`}
            label="backend pytest checks"
            accent={C.ink}
            width={352}
          />
        </Reveal>
        <Reveal frame={frame} fps={fps} at={2.85} y={26}>
          <Metric
            value={`${Math.round(37 * ease.outExpo(clamp01((t - 2.85) / 1.1)))}`}
            label="Playwright E2E journeys"
            accent={C.skyDeep}
            width={352}
          />
        </Reveal>
        <Reveal frame={frame} fps={fps} at={3.5} y={26}>
          <Metric
            value={`${Math.round(20 * ease.outExpo(clamp01((t - 3.5) / 1.1)))}`}
            label="VS Code unit tests"
            accent={C.ink}
            width={352}
          />
        </Reveal>
        <Reveal frame={frame} fps={fps} at={4.15} y={26}>
          <Metric
            value={`${(99.94 * ease.outExpo(clamp01((t - 4.15) / 1.3))).toFixed(2)}%`}
            label="AST compression"
            accent={C.emeraldDeep}
            width={392}
          />
        </Reveal>
      </div>

      {/* licence + urls */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 960,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 30,
        }}
      >
        <Reveal frame={frame} fps={fps} at={9.2} y={20}>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 16,
              padding: "14px 30px",
              borderRadius: 999,
              background: "rgba(16,185,129,0.10)",
              border: `1.5px solid ${C.emerald}44`,
              fontFamily: FONT,
              fontSize: 27,
              fontWeight: 600,
              color: C.emeraldDeep,
            }}
          >
            <Dot color={C.emerald} size={12} />
            Apache-2.0 licensed
          </div>
        </Reveal>

        <Reveal frame={frame} fps={fps} at={10.1} y={20}>
          <div style={{ display: "flex", gap: 22 }}>
            <UrlPill>repo-scope-nu.vercel.app</UrlPill>
            <UrlPill>github.com/adityapatel5912/RepoScope-HybridAI</UrlPill>
          </div>
        </Reveal>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 84,
          textAlign: "center",
          fontFamily: MONO,
          fontSize: 24,
          color: C.faint,
          opacity: clamp01((t - 11.4) / 0.8),
          letterSpacing: 1,
        }}
      >
        #BuildHybridAI 2026
      </div>
    </AbsoluteFill>
  );
};
