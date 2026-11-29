import React from "react";
import { C, FONT, MONO, SHADOW, ease, clamp01 } from "../theme";

/* ─────────────────────────  Backdrop  ───────────────────────── */

export const Backdrop: React.FC<{ frame: number; fps: number; accent?: string }> = ({
  frame,
  fps,
  accent = C.emerald,
}) => {
  const t = frame / fps;
  const drift = Math.sin(t * 0.18) * 40;
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        background: C.cream,
        overflow: "hidden",
      }}
    >
      {/* paper grain: fine dot grid */}
      <div
        style={{
          position: "absolute",
          inset: -100,
          backgroundImage: `radial-gradient(circle, rgba(26,26,26,0.055) 1px, transparent 1px)`,
          backgroundSize: "34px 34px",
          backgroundPosition: `${drift}px ${drift * 0.6}px`,
          opacity: 0.9,
        }}
      />
      {/* warm wash */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(120% 80% at 12% -10%, rgba(255,255,255,0.9), rgba(255,255,255,0) 60%)`,
        }}
      />
      {/* accent bloom */}
      <div
        style={{
          position: "absolute",
          width: 1800,
          height: 1800,
          left: -500 + drift * 1.5,
          top: -900,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${accent}14, transparent 62%)`,
        }}
      />
      {/* vignette */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(110% 85% at 50% 45%, rgba(0,0,0,0) 55%, rgba(26,26,26,0.06) 100%)`,
        }}
      />
    </div>
  );
};

/* ─────────────────────────  Type  ───────────────────────── */

export const Eyebrow: React.FC<{
  children: React.ReactNode;
  color?: string;
  style?: React.CSSProperties;
}> = ({ children, color = C.muted, style }) => (
  <div
    style={{
      fontFamily: FONT,
      fontSize: 26,
      fontWeight: 600,
      letterSpacing: 4.2,
      textTransform: "uppercase",
      color,
      ...style,
    }}
  >
    {children}
  </div>
);

export const H1: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => (
  <div
    style={{
      fontFamily: FONT,
      fontSize: 108,
      lineHeight: 1.06,
      fontWeight: 700,
      letterSpacing: -2.2,
      color: C.ink,
      ...style,
    }}
  >
    {children}
  </div>
);

export const H2: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({
  children,
  style,
}) => (
  <div
    style={{
      fontFamily: FONT,
      fontSize: 62,
      lineHeight: 1.12,
      fontWeight: 700,
      letterSpacing: -1.1,
      color: C.ink,
      ...style,
    }}
  >
    {children}
  </div>
);

export const Body: React.FC<{
  children: React.ReactNode;
  size?: number;
  color?: string;
  style?: React.CSSProperties;
}> = ({ children, size = 34, color = C.inkSoft, style }) => (
  <div
    style={{
      fontFamily: FONT,
      fontSize: size,
      lineHeight: 1.42,
      fontWeight: 400,
      color,
      ...style,
    }}
  >
    {children}
  </div>
);

export const Mono: React.FC<{
  children: React.ReactNode;
  size?: number;
  color?: string;
  style?: React.CSSProperties;
}> = ({ children, size = 28, color = C.inkSoft, style }) => (
  <div
    style={{
      fontFamily: MONO,
      fontSize: size,
      lineHeight: 1.5,
      color,
      letterSpacing: -0.2,
      ...style,
    }}
  >
    {children}
  </div>
);

/* ─────────────────────────  Reveal  ───────────────────────── */

export const Reveal: React.FC<{
  frame: number;
  fps: number;
  at: number;
  dur?: number;
  y?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ frame, fps, at: start, dur = 0.7, y = 26, children, style }) => {
  const p = ease.out(clamp01((frame / fps - start) / dur));
  return (
    <div
      style={{
        opacity: p,
        transform: `translateY(${(1 - p) * y}px)`,
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/* ─────────────────────────  Surfaces  ───────────────────────── */

export const Card: React.FC<{
  children: React.ReactNode;
  style?: React.CSSProperties;
  pad?: number;
  radius?: number;
}> = ({ children, style, pad = 40, radius = 22 }) => (
  <div
    style={{
      background: C.paper,
      border: `1.5px solid ${C.creamLine}`,
      borderRadius: radius,
      boxShadow: SHADOW.card,
      padding: pad,
      ...style,
    }}
  >
    {children}
  </div>
);

export const Chip: React.FC<{
  children: React.ReactNode;
  color?: string;
  bg?: string;
  mono?: boolean;
  style?: React.CSSProperties;
}> = ({ children, color = C.inkSoft, bg = "rgba(26,26,26,0.05)", mono, style }) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 12,
      padding: "12px 24px",
      borderRadius: 999,
      background: bg,
      color,
      fontFamily: mono ? MONO : FONT,
      fontSize: 26,
      fontWeight: 600,
      letterSpacing: 0.2,
      whiteSpace: "nowrap",
      ...style,
    }}
  >
    {children}
  </div>
);

export const Dot: React.FC<{ color: string; size?: number; pulse?: number }> = ({
  color,
  size = 14,
  pulse = 0,
}) => (
  <span
    style={{
      display: "inline-block",
      width: size,
      height: size,
      borderRadius: "50%",
      background: color,
      boxShadow: `0 0 0 ${6 + pulse * 10}px ${color}22`,
    }}
  />
);

/* ─────────────────────────  Chapter lower-third  ───────────────────────── */

export const ChapterMark: React.FC<{
  frame: number;
  fps: number;
  chapter: number;
  title: string;
  subtitle?: string;
  accent?: string;
  /** seconds after scene start */
  at?: number;
  out?: number;
}> = ({ frame, fps, chapter, title, subtitle, accent = C.emerald, at: start = 0, out }) => {
  const t = frame / fps;
  const pin = ease.outExpo(clamp01((t - start) / 0.85));
  const pout = out != null ? clamp01((t - out) / 0.5) : 0;
  const p = pin * (1 - pout);
  if (p <= 0.001) return null;

  return (
    <div
      style={{
        position: "absolute",
        left: 96,
        bottom: 92,
        display: "flex",
        alignItems: "stretch",
        gap: 0,
        opacity: p,
        transform: `translateX(${(1 - pin) * -60 + pout * -30}px)`,
      }}
    >
      <div
        style={{
          width: 8,
          borderRadius: 4,
          background: accent,
          marginRight: 34,
        }}
      />
      <div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 18,
            marginBottom: 14,
          }}
        >
          <span
            style={{
              fontFamily: MONO,
              fontSize: 27,
              fontWeight: 700,
              color: accent,
              letterSpacing: 1,
            }}
          >
            {String(chapter).padStart(2, "0")}
          </span>
          <span
            style={{
              width: 44,
              height: 2,
              background: C.creamLine,
              display: "inline-block",
            }}
          />
          <span
            style={{
              fontFamily: FONT,
              fontSize: 24,
              fontWeight: 600,
              letterSpacing: 3.4,
              textTransform: "uppercase",
              color: C.muted,
            }}
          >
            Chapter {chapter} of 6
          </span>
        </div>
        <div
          style={{
            fontFamily: FONT,
            fontSize: 60,
            fontWeight: 700,
            letterSpacing: -1.1,
            color: C.ink,
            lineHeight: 1.08,
            textShadow: "0 1px 0 rgba(250,247,240,0.9)",
          }}
        >
          {title}
        </div>
        {subtitle ? (
          <div
            style={{
              fontFamily: FONT,
              fontSize: 30,
              fontWeight: 400,
              color: C.muted,
              marginTop: 12,
              maxWidth: 1500,
              lineHeight: 1.35,
            }}
          >
            {subtitle}
          </div>
        ) : null}
      </div>
    </div>
  );
};
