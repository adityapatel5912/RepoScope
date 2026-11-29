import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, Img, staticFile } from "remotion";
import { C, FONT, MONO, SHADOW, clamp01, ease } from "../theme";
import { Backdrop, ChapterMark, Chip, Dot, Reveal } from "../components/ui";

const StatCard: React.FC<{
  frame: number;
  fps: number;
  at: number;
  x: number;
  y: number;
  label: string;
  value: string;
  accent: string;
}> = ({ frame, fps, at, x, y, label, value, accent }) => {
  const p = ease.outExpo(clamp01((frame / fps - at) / 0.55));
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        opacity: p,
        transform: `translateY(${(1 - p) * 16}px)`,
        display: "flex",
        alignItems: "center",
        gap: 18,
        padding: "16px 26px",
        borderRadius: 16,
        background: "rgba(255,255,255,0.97)",
        border: `1.5px solid ${accent}55`,
        boxShadow: SHADOW.lift,
      }}
    >
      <div style={{ width: 6, height: 38, borderRadius: 3, background: accent }} />
      <div>
        <div style={{ fontFamily: MONO, fontSize: 32, fontWeight: 700, color: C.ink, lineHeight: 1 }}>
          {value}
        </div>
        <div style={{ fontFamily: FONT, fontSize: 21, color: C.muted, marginTop: 6, letterSpacing: 0.4 }}>
          {label}
        </div>
      </div>
    </div>
  );
};

/* ── designed six-node mind map (root + five pillars), TB layout ── */
const PILLARS = [
  { name: "Frontend & UI", n: 8, accent: C.sky },
  { name: "Backend & Core", n: 63, accent: C.emerald },
  { name: "Infrastructure & Delivery", n: 10, accent: C.amber },
  { name: "Tests & Fixtures", n: 3, accent: C.violet },
  { name: "Docs & Knowledge", n: 42, accent: "#B08968" },
];

const MindMap: React.FC<{ frame: number; fps: number; p: number }> = ({ frame, fps, p }) => {
  const t = frame / fps;
  const W = 2320;
  const cx = W / 2;
  const pillarY = 520;
  const gap = 430;
  const startX = cx - (gap * (PILLARS.length - 1)) / 2;

  return (
    <div style={{ position: "absolute", left: 120, top: 150, width: W, height: 1150 }}>
      {/* connectors */}
      <svg width={W} height={1150} style={{ position: "absolute", inset: 0 }}>
        <line x1={cx} y1={150} x2={cx} y2={pillarY} stroke={C.creamLine} strokeWidth={2.5} />
        {PILLARS.map((_, i) => {
          const x = startX + i * gap;
          const draw = ease.out(clamp01((t - 12.8 - i * 0.09) / 0.6));
          return (
            <g key={i}>
              <line x1={cx} y1={pillarY} x2={cx} y2={pillarY - 70} stroke={C.creamLine} strokeWidth={2.5} />
              <path
                d={`M ${cx} ${pillarY - 70} L ${cx} ${pillarY - 40} L ${x} ${pillarY - 40} L ${x} ${pillarY}`}
                fill="none"
                stroke={PILLARS[i].accent}
                strokeWidth={2.5}
                strokeDasharray="1200"
                strokeDashoffset={1200 * (1 - draw)}
                opacity={0.55}
              />
            </g>
          );
        })}
      </svg>

      {/* root */}
      <div
        style={{
          position: "absolute",
          left: cx - 320,
          top: 60,
          width: 640,
          padding: "20px 26px",
          borderRadius: 14,
          background: C.ink,
          color: C.cream,
          textAlign: "center",
          fontFamily: MONO,
          fontSize: 26,
          fontWeight: 700,
          boxShadow: SHADOW.lift,
        }}
      >
        adityapatel5912/RepoScope-HybridAI
        <div style={{ fontFamily: FONT, fontSize: 19, fontWeight: 500, color: "rgba(250,247,240,0.6)", marginTop: 6 }}>
          root · 631 files
        </div>
      </div>

      {/* pillars */}
      {PILLARS.map((pl, i) => {
        const x = startX + i * gap;
        const pp = ease.out(clamp01((t - 13.0 - i * 0.09) / 0.5));
        return (
          <div
            key={pl.name}
            style={{
              position: "absolute",
              left: x - 195,
              top: pillarY,
              width: 390,
              opacity: pp,
              transform: `translateY(${(1 - pp) * 18}px) scale(${0.97 + pp * 0.03})`,
              padding: "18px 20px",
              borderRadius: 14,
              background: C.paper,
              border: `1.5px solid ${pl.accent}55`,
              boxShadow: SHADOW.card,
              textAlign: "center",
            }}
          >
            <div style={{ fontFamily: FONT, fontSize: 23, fontWeight: 700, color: C.ink, lineHeight: 1.25 }}>
              {pl.name}
            </div>
            <div style={{ fontFamily: MONO, fontSize: 20, color: pl.accent, marginTop: 8, fontWeight: 700 }}>
              {pl.n} groups
            </div>
          </div>
        );
      })}

      {/* expanded leaves under Backend & Core */}
      {["graph_builder.py", "main.py", "taint.py", "citation_verifier.py", "orchestrator.py"].map((f, i) => {
        const pp = ease.out(clamp01((t - 14.2 - i * 0.1) / 0.45));
        const x = startX + 1 * gap;
        return (
          <div
            key={f}
            style={{
              position: "absolute",
              left: x - 165,
              top: pillarY + 150 + i * 62,
              width: 330,
              opacity: pp,
              transform: `translateY(${(1 - pp) * 10}px)`,
              padding: "10px 16px",
              borderRadius: 9,
              background: "rgba(26,26,26,0.035)",
              border: `1px solid ${C.creamLine}`,
              fontFamily: MONO,
              fontSize: 19,
              color: C.inkSoft,
              textAlign: "center",
            }}
          >
            {f}
          </div>
        );
      })}
    </div>
  );
};

export const Scene2: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const push = ease.inOut(clamp01(t / 10.5));
  const cropW = 2560 - 150 * push;
  const cropH = 1440 - 84 * push;
  const cropX = (2560 - cropW) * 0.5;
  const cropY = (1440 - cropH) * 0.46;
  const scale = 2560 / cropW;

  const mm = clamp01((t - 11.6) / 0.9);
  const showMap = ease.outExpo(clamp01((t - 12.2) / 0.8));

  return (
    <AbsoluteFill>
      <Backdrop frame={frame} fps={fps} accent={C.emerald} />

      {/* graph plate */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 1 - mm,
          transform: `scale(${1 - mm * 0.03})`,
        }}
      >
        <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
          <Img
            src={staticFile("shots/s2_graph.png")}
            style={{
              width: "100%",
              height: "100%",
              objectFit: "cover",
              transform: `scale(${1 + push * 0.04})`,
              transformOrigin: "54% 44%",
            }}
          />
        </div>
      </div>

      {/* left scrim so telemetry sits on clean paper */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 900,
          background: `linear-gradient(90deg, ${C.cream} 0%, rgba(250,247,240,0.97) 42%, rgba(250,247,240,0) 100%)`,
          opacity: 1 - mm,
        }}
      />

      {/* lower-third scrim */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 340,
          background: `linear-gradient(180deg, rgba(250,247,240,0) 0%, rgba(250,247,240,0.9) 48%, ${C.cream} 100%)`,
          opacity: 1 - mm,
        }}
      />
      <div style={{ opacity: 1 - mm }}>
        <Reveal frame={frame} fps={fps} at={1.6} y={16}>
          <div style={{ position: "absolute", left: 150, top: 168, width: 620 }}>
            <div style={{ fontFamily: MONO, fontSize: 21, fontWeight: 700, letterSpacing: 3, color: C.emerald, textTransform: "uppercase" }}>
              Live graph
            </div>
            <div style={{ fontFamily: FONT, fontSize: 54, fontWeight: 700, letterSpacing: -1.2, color: C.ink, lineHeight: 1.12, marginTop: 14 }}>
              The whole repo,
              <br />
              one canvas.
            </div>
          </div>
        </Reveal>
        <StatCard frame={frame} fps={fps} at={2.4} x={150} y={430} label="files parsed" value="631" accent={C.emerald} />
        <StatCard frame={frame} fps={fps} at={4.2} x={150} y={556} label="AST nodes · import edges" value="2,832 · 5,026" accent={C.sky} />
        <StatCard frame={frame} fps={fps} at={6.0} x={150} y={682} label="ranked by PageRank centrality" value="6 layers" accent={C.amber} />
      </div>

      {/* mind map */}
      <div style={{ opacity: mm }}>
        <MindMap frame={frame} fps={fps} p={mm} />
        <Reveal frame={frame} fps={fps} at={13.6}>
          <div style={{ position: "absolute", right: 130, top: 130, display: "flex", gap: 14 }}>
            <Chip bg="rgba(16,185,129,0.12)" color={C.emeraldDeep} style={{ fontSize: 22 }}>
              TB / LR hierarchy
            </Chip>
            <Chip bg="rgba(14,165,233,0.12)" color={C.skyDeep} style={{ fontSize: 22 }}>
              root + five pillars
            </Chip>
          </div>
        </Reveal>
      </div>

      <ChapterMark
        frame={frame}
        fps={fps}
        chapter={2}
        title="Architecture Graph & Mind Map"
        subtitle="Every file, symbol and import edge on one canvas"
        accent={C.emerald}
        at={0.5}
        out={19.4}
      />
    </AbsoluteFill>
  );
};
