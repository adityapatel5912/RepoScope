import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { C, FONT, MONO, SHADOW, clamp01, ease } from "../theme";
import { Backdrop, ChapterMark, Chip, Dot, Reveal } from "../components/ui";

/* deterministic pseudo-random */
const rnd = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};

const TokenField: React.FC<{ frame: number; fps: number; collapse: number; cols?: number; rows?: number }> = ({
  frame,
  fps,
  collapse,
  cols = 34,
  rows = 18,
}) => {
  const t = frame / fps;
  const cell = 26;
  const gap = 5;
  const items: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      const appear = 0.55 + rnd(i) * 4.6;
      const p = clamp01((t - appear) / 0.5);
      if (p <= 0) continue;
      const hue = rnd(i + 999);
      const color =
        hue > 0.93 ? C.red : hue > 0.86 ? C.amber : hue > 0.7 ? C.inkSoft : C.faint;
      const isSecret = hue > 0.93;
      const shrink = 1 - collapse * 0.3;
      const fade = 1 - collapse * 0.22;
      items.push(
        <div
          key={i}
          style={{
            position: "absolute",
            left: c * (cell + gap) + (collapse * (17 - c) * 12),
            top: r * (cell + gap) * 0.62 + (collapse * (9 - r) * 9),
            width: cell * shrink,
            height: 9 * shrink,
            borderRadius: 3,
            background: color,
            opacity: p * (isSecret ? 0.95 : 0.42) * fade,
            boxShadow: isSecret ? `0 0 0 3px ${C.red}22` : undefined,
          }}
        />,
      );
    }
  }
  return <div style={{ position: "absolute", inset: 0 }}>{items}</div>;
};

const Panel: React.FC<{
  title: string;
  sub: string;
  accent: string;
  x: number;
  y: number;
  w: number;
  h: number;
  children: React.ReactNode;
  glow?: number;
}> = ({ title, sub, accent, x, y, w, h, children, glow = 0 }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: w,
      height: h,
      background: C.paper,
      border: `1.5px solid ${glow > 0.5 ? accent + "66" : C.creamLine}`,
      borderRadius: 24,
      boxShadow: glow > 0 ? `0 24px 70px ${accent}18, ${SHADOW.card}` : SHADOW.card,
      overflow: "hidden",
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "26px 34px 20px",
        borderBottom: `1.5px solid ${C.creamLine}`,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Dot color={accent} size={12} />
        <span
          style={{
            fontFamily: FONT,
            fontSize: 24,
            fontWeight: 700,
            letterSpacing: 2.6,
            textTransform: "uppercase",
            color: C.inkSoft,
          }}
        >
          {title}
        </span>
      </div>
      <span style={{ fontFamily: MONO, fontSize: 23, color: C.faint }}>{sub}</span>
    </div>
    {children}
  </div>
);

export const Scene1: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const countRaw = interpolate(t, [0.8, 4.6], [0, 5_690_000], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease.out,
  });
  const collapse = ease.inOut(clamp01((t - 9.4) / 1.5));
  const showRight = clamp01((t - 10.2) / 0.9);
  const pct = interpolate(t, [10.6, 14.0], [0, 99.9], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: ease.outExpo,
  });
  const zero = clamp01((t - 19.6) / 0.9);

  const leftDim = 1 - showRight * 0.45;

  return (
    <AbsoluteFill>
      <Backdrop frame={frame} fps={fps} accent={C.red} />

      {/* headline */}
      <div style={{ position: "absolute", left: 170, top: 138, width: 2100 }}>
        <Reveal frame={frame} fps={fps} at={0.2}>
          <div
            style={{
              fontFamily: FONT,
              fontSize: 25,
              fontWeight: 700,
              letterSpacing: 4.6,
              textTransform: "uppercase",
              color: C.red,
            }}
          >
            The context &amp; privacy gap
          </div>
        </Reveal>
        <Reveal frame={frame} fps={fps} at={0.35} y={20}>
          <div
            style={{
              fontFamily: FONT,
              fontSize: 74,
              fontWeight: 700,
              letterSpacing: -1.8,
              color: C.ink,
              marginTop: 16,
            }}
          >
            Raw code doesn't fit. Compressed context does.
          </div>
        </Reveal>
      </div>

      {/* LEFT — raw repository */}
      <div style={{ opacity: leftDim, transition: "none" }}>
        <Panel
          title="Raw repository"
          sub="polyglot · 631 files"
          accent={C.red}
          x={170}
          y={404}
          w={1020}
          h={520}
        >
          <div style={{ position: "absolute", left: 34, top: 84, right: 34, bottom: 96, overflow: "hidden" }}>
            <TokenField frame={frame} fps={fps} collapse={collapse} />
          </div>

          <div
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              bottom: 0,
              height: 84,
              background: `linear-gradient(180deg, rgba(255,255,255,0) 0%, ${C.paper} 55%)`,
            }}
          />

          <div
            style={{
              position: "absolute",
              left: 34,
              bottom: 26,
              display: "flex",
              alignItems: "baseline",
              gap: 16,
            }}
          >
            <span
              style={{
                fontFamily: MONO,
                fontSize: 52,
                fontWeight: 700,
                color: C.ink,
                letterSpacing: -1.5,
              }}
            >
              {Math.round(countRaw).toLocaleString("en-US")}
            </span>
            <span style={{ fontFamily: FONT, fontSize: 26, color: C.muted }}>tokens</span>
          </div>

          <div style={{ position: "absolute", right: 30, bottom: 30, display: "flex", gap: 10 }}>
            <Chip bg="rgba(220,38,38,0.10)" color={C.red} style={{ fontSize: 21, padding: "8px 18px" }}>
              API keys
            </Chip>
            <Chip bg="rgba(220,38,38,0.10)" color={C.red} style={{ fontSize: 21, padding: "8px 18px" }}>
              proprietary source
            </Chip>
          </div>
        </Panel>
      </div>

      {/* warning under left card */}
      <Reveal frame={frame} fps={fps} at={5.0} y={16}>
        <div
          style={{
            position: "absolute",
            left: 170,
            top: 884,
            display: "flex",
            gap: 14,
            opacity: (1 - showRight * 0.6) * 0.95,
          }}
        >
          <Chip bg="rgba(26,26,26,0.055)" color={C.inkSoft} style={{ fontSize: 24 }}>
            ✕ &nbsp;Exceeds on-device context
          </Chip>
          <Chip bg="rgba(220,38,38,0.09)" color={C.red} style={{ fontSize: 24 }}>
            ✕ &nbsp;Secrets leave your machine
          </Chip>
        </div>
      </Reveal>

      {/* compression arrow */}
      <div
        style={{
          position: "absolute",
          left: 1212,
          top: 600,
          width: 150,
          height: 84,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          opacity: clamp01((t - 9.6) / 0.7),
          transform: `scaleX(${0.5 + clamp01((t - 9.6) / 0.7) * 0.5})`,
        }}
      >
        <svg width="120" height="60" viewBox="0 0 120 60">
          <path d="M4 30 H96" stroke={C.emerald} strokeWidth="5" strokeLinecap="round" />
          <path d="M78 10 L102 30 L78 50" fill="none" stroke={C.emerald} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>

      {/* RIGHT — compressed context */}
      <div style={{ opacity: showRight }}>
        <Panel
          title="RepoScope context"
          sub="AST + PageRank"
          accent={C.emerald}
          x={1372}
          y={404}
          w={1018}
          h={520}
          glow={showRight}
        >
          <div style={{ position: "absolute", left: 34, top: 104, right: 34 }}>
            {Array.from({ length: 9 }).map((_, i) => {
              const p = clamp01((t - 10.6 - i * 0.075) / 0.5);
              const w = [92, 74, 86, 63, 80, 58, 88, 69, 52][i];
              return (
                <div
                  key={i}
                  style={{
                    height: 15,
                    width: `${w * p}%`,
                    marginBottom: 15,
                    borderRadius: 4,
                    background: i % 4 === 0 ? C.emerald : i % 3 === 0 ? C.sky : C.ink,
                    opacity: 0.24 + (i % 3) * 0.12,
                  }}
                />
              );
            })}
            <div
              style={{
                marginTop: 22,
                fontFamily: MONO,
                fontSize: 21,
                color: C.faint,
                opacity: clamp01((t - 11.6) / 0.6),
              }}
            >
              symbols · imports · call edges · PageRank ranks
            </div>
          </div>

          <div style={{ position: "absolute", left: 34, bottom: 26, display: "flex", alignItems: "baseline", gap: 14 }}>
            <span style={{ fontFamily: MONO, fontSize: 52, fontWeight: 700, color: C.emeraldDeep, letterSpacing: -1.5 }}>
              3,500
            </span>
            <span style={{ fontFamily: FONT, fontSize: 26, color: C.muted }}>tokens</span>
          </div>
        </Panel>
      </div>

      {/* the headline stat */}
      <div
        style={{
          position: "absolute",
          right: 174,
          top: 150,
          textAlign: "right",
          opacity: showRight,
          transform: `translateY(${(1 - showRight) * 18}px)`,
        }}
      >
        <div
          style={{
            fontFamily: FONT,
            fontSize: 118,
            fontWeight: 700,
            letterSpacing: -4,
            lineHeight: 1,
            color: C.emeraldDeep,
          }}
        >
          {pct.toFixed(1)}%
        </div>
        <div
          style={{
            fontFamily: FONT,
            fontSize: 27,
            fontWeight: 600,
            letterSpacing: 2.4,
            textTransform: "uppercase",
            color: C.muted,
            marginTop: 10,
          }}
        >
          smaller context
        </div>
      </div>

      {/* zero-bytes strip */}
      <div
        style={{
          position: "absolute",
          left: 170,
          right: 170,
          top: 972,
          height: 118,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 44px",
          borderRadius: 22,
          background: zero > 0 ? "rgba(16,185,129,0.07)" : C.paper,
          border: `1.5px solid ${zero > 0 ? C.emerald + "55" : C.creamLine}`,
          opacity: clamp01((t - 19.2) / 0.8),
          transform: `translateY(${(1 - clamp01((t - 19.2) / 0.8)) * 20}px)`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <Dot color={C.emerald} size={14} pulse={Math.sin(t * 4) * 0.5 + 0.5} />
          <span style={{ fontFamily: FONT, fontSize: 34, fontWeight: 600, color: C.ink }}>
            Chrome Gemini Nano · on-device inference
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <span
            style={{
              fontFamily: MONO,
              fontSize: 40,
              fontWeight: 700,
              color: C.emeraldDeep,
            }}
          >
            0 B
          </span>
          <span style={{ fontFamily: FONT, fontSize: 30, color: C.muted }}>uploaded</span>
        </div>
      </div>

      {/* real-UI evidence: the app's own compression readout */}
      <Reveal frame={frame} fps={fps} at={15.0} y={14}>
        <div
          style={{
            position: "absolute",
            right: 168,
            bottom: 96,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-end",
            gap: 10,
          }}
        >
          <div
            style={{
              fontFamily: MONO,
              fontSize: 18,
              letterSpacing: 2,
              textTransform: "uppercase",
              color: C.faint,
            }}
          >
            live UI · agent context
          </div>
          <div
            style={{
              width: 300,
              height: 300,
              borderRadius: 14,
              overflow: "hidden",
              border: `1.5px solid ${C.creamLine}`,
              boxShadow: SHADOW.card,
              background: C.paper,
            }}
          >
            <Img
              src={staticFile("shots/evidence_ctx.png")}
              style={{ width: "100%", height: "100%", objectFit: "cover" }}
            />
          </div>
        </div>
      </Reveal>

      <ChapterMark
        frame={frame}
        fps={fps}
        chapter={1}
        title="The Context & Privacy Gap"
        subtitle="99.9% less context · 5.69M → 7.9k tokens (live UI)"
        accent={C.red}
        at={0.9}
        out={27.6}
      />
    </AbsoluteFill>
  );
};
