import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { C, FONT, MONO, clamp01, ease } from "../theme";
import { Backdrop, Chip, Reveal } from "../components/ui";
import { Wordmark } from "../components/brand";

/** Deterministic node-graph motif for the right side of the title card. */
const NODES = [
  { x: 0.62, y: 0.24, r: 7, a: 0.0 },
  { x: 0.78, y: 0.16, r: 5, a: 0.3 },
  { x: 0.88, y: 0.32, r: 6, a: 0.6 },
  { x: 0.72, y: 0.42, r: 9, a: 0.2 },
  { x: 0.9, y: 0.52, r: 5, a: 0.9 },
  { x: 0.64, y: 0.58, r: 6, a: 0.5 },
  { x: 0.8, y: 0.68, r: 7, a: 0.1 },
  { x: 0.94, y: 0.74, r: 4, a: 0.7 },
  { x: 0.7, y: 0.8, r: 5, a: 0.35 },
  { x: 0.58, y: 0.66, r: 4, a: 0.8 },
];
const EDGES: [number, number][] = [
  [0, 1], [1, 2], [0, 3], [3, 4], [3, 5], [5, 6], [6, 7], [6, 8], [5, 9], [0, 5], [2, 4],
];

const GraphMotif: React.FC<{ frame: number; fps: number }> = ({ frame, fps }) => {
  const t = frame / fps;
  const drift = Math.sin(t * 0.5) * 8;
  return (
    <svg
      width={2560}
      height={1440}
      style={{ position: "absolute", inset: 0, opacity: 0.5 }}
    >
      {EDGES.map(([a, b], i) => {
        const p = ease.out(clamp01((t - 1.1 - i * 0.055) / 0.8));
        const A = NODES[a];
        const B = NODES[b];
        const x1 = A.x * 2560;
        const y1 = A.y * 1440 + drift * (i % 3);
        const x2 = B.x * 2560;
        const y2 = B.y * 1440 + drift * (i % 3);
        return (
          <line
            key={i}
            x1={x1}
            y1={y1}
            x2={x1 + (x2 - x1) * p}
            y2={y1 + (y2 - y1) * p}
            stroke={i % 4 === 0 ? C.emerald : C.ink}
            strokeWidth={i % 4 === 0 ? 2.2 : 1.4}
            opacity={i % 4 === 0 ? 0.34 : 0.14}
          />
        );
      })}
      {NODES.map((n, i) => {
        const p = ease.out(clamp01((t - 0.7 - n.a) / 0.6));
        const s = 0.6 + p * 0.4;
        return (
          <g key={i} opacity={p}>
            <circle
              cx={n.x * 2560}
              cy={n.y * 1440 + drift}
              r={n.r * 7 * s}
              fill={i % 3 === 0 ? C.emerald : C.sky}
              opacity={0.07}
            />
            <circle
              cx={n.x * 2560}
              cy={n.y * 1440 + drift}
              r={n.r * s}
              fill={i % 3 === 0 ? C.emerald : C.ink}
              opacity={0.55}
            />
          </g>
        );
      })}
    </svg>
  );
};

export const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const lineW = ease.outExpo(clamp01((t - 0.35) / 0.9)) * 100;

  return (
    <AbsoluteFill>
      <Backdrop frame={frame} fps={fps} accent={C.emerald} />
      <GraphMotif frame={frame} fps={fps} />

      <div style={{ position: "absolute", left: 150, top: 132 }}>
        <Reveal frame={frame} fps={fps} at={0.1} y={16}>
          <Wordmark size={58} />
        </Reveal>
      </div>

      <div style={{ position: "absolute", left: 150, top: 430, width: 1560 }}>
        <Reveal frame={frame} fps={fps} at={0.45} y={22}>
          <div
            style={{
              fontFamily: FONT,
              fontSize: 26,
              fontWeight: 700,
              letterSpacing: 5,
              textTransform: "uppercase",
              color: C.emerald,
            }}
          >
            #BuildHybridAI 2026
          </div>
        </Reveal>

        <Reveal frame={frame} fps={fps} at={0.7} y={30}>
          <div
            style={{
              fontFamily: FONT,
              fontSize: 116,
              fontWeight: 700,
              letterSpacing: -3,
              lineHeight: 1.02,
              color: C.ink,
              marginTop: 26,
            }}
          >
            Repo intelligence that
            <br />
            never leaves your browser.
          </div>
        </Reveal>

        <div
          style={{
            height: 3,
            width: `${lineW}%`,
            maxWidth: 620,
            background: `linear-gradient(90deg, ${C.emerald}, ${C.sky})`,
            borderRadius: 2,
            marginTop: 40,
            marginBottom: 40,
          }}
        />

        <Reveal frame={frame} fps={fps} at={2.0} y={24}>
          <div style={{ display: "flex", gap: 18, flexWrap: "wrap" }}>
            <Chip bg="rgba(16,185,129,0.10)" color={C.emeraldDeep}>
              AST + PageRank
            </Chip>
            <Chip bg="rgba(14,165,233,0.10)" color={C.skyDeep}>
              Gemini Nano, on-device
            </Chip>
            <Chip bg="rgba(245,158,11,0.12)" color={C.amberDeep}>
              6-engine security
            </Chip>
          </div>
        </Reveal>
      </div>

      <div
        style={{
          position: "absolute",
          left: 150,
          bottom: 96,
          fontFamily: MONO,
          fontSize: 24,
          color: C.faint,
          opacity: interpolate(t, [2.4, 3.2], [0, 1], { extrapolateRight: "clamp" }),
        }}
      >
        Apache-2.0 · repo-scope-nu.vercel.app
      </div>
    </AbsoluteFill>
  );
};
