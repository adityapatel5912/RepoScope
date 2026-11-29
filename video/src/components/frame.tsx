import React from "react";
import { Img, staticFile } from "remotion";
import { C, SHADOW, clamp01, ease } from "../theme";

/**
 * A captured 2560×1440 app frame, optionally panned and scaled.
 * `zoomTo` is expressed in source pixels so crops stay pixel-exact.
 */
export const Shot: React.FC<{
  src: string;
  frame: number;
  fps: number;
  /** source image size */
  sw?: number;
  sh?: number;
  /** output box */
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  /** crop rect in source px at t=0 and t=1 */
  from?: { x: number; y: number; w: number; h: number };
  to?: { x: number; y: number; w: number; h: number };
  /** seconds to run the move */
  start?: number;
  dur?: number;
  radius?: number;
  shadow?: boolean;
  chrome?: boolean;
  style?: React.CSSProperties;
}> = ({
  src,
  frame,
  fps,
  sw = 2560,
  sh = 1440,
  x = 0,
  y = 0,
  w,
  h,
  from,
  to,
  start = 0,
  dur = 8,
  radius = 20,
  shadow = true,
  chrome = false,
  style,
}) => {
  const p = ease.inOut(clamp01((frame / fps - start) / dur));
  const a = from ?? { x: 0, y: 0, w: sw, h: sh };
  const b = to ?? a;
  const cx = a.x + (b.x - a.x) * p;
  const cy = a.y + (b.y - a.y) * p;
  const cw = a.w + (b.w - a.w) * p;
  const ch = a.h + (b.h - a.h) * p;

  const boxW = w ?? sw;
  const boxH = h ?? sh;
  const scale = boxW / cw;

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: boxW,
        height: boxH,
        borderRadius: radius,
        overflow: "hidden",
        background: C.paper,
        border: chrome ? `1.5px solid ${C.creamLine}` : undefined,
        boxShadow: shadow ? SHADOW.lift : undefined,
        ...style,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{
          position: "absolute",
          width: sw * scale,
          height: sh * scale,
          left: -cx * scale,
          top: -cy * scale,
          maxWidth: "none",
        }}
      />
    </div>
  );
};

/** Small floating badge, used for telemetry callouts. */
export const Callout: React.FC<{
  frame: number;
  fps: number;
  at: number;
  x: number;
  y: number;
  children: React.ReactNode;
  accent?: string;
  style?: React.CSSProperties;
}> = ({ frame, fps, at: start, x, y, children, accent = C.emerald, style }) => {
  const p = ease.outExpo(clamp01((frame / fps - start) / 0.55));
  if (p <= 0) return null;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        opacity: p,
        transform: `translateY(${(1 - p) * 18}px) scale(${0.96 + p * 0.04})`,
        transformOrigin: "left top",
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "14px 26px",
        borderRadius: 999,
        background: "rgba(255,255,255,0.96)",
        border: `1.5px solid ${accent}44`,
        boxShadow: SHADOW.card,
        backdropFilter: "blur(6px)",
        ...style,
      }}
    >
      {children}
    </div>
  );
};

/** Thin pointer line from a callout to the thing it describes. */
export const Leader: React.FC<{
  frame: number;
  fps: number;
  at: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color?: string;
  dur?: number;
}> = ({ frame, fps, at: start, x1, y1, x2, y2, color = C.emerald, dur = 0.5 }) => {
  const p = ease.out(clamp01((frame / fps - start) / dur));
  if (p <= 0) return null;
  const len = Math.hypot(x2 - x1, y2 - y1);
  return (
    <svg
      style={{ position: "absolute", left: 0, top: 0, width: 2560, height: 1440, pointerEvents: "none" }}
    >
      <line
        x1={x1}
        y1={y1}
        x2={x1 + (x2 - x1) * p}
        y2={y1 + (y2 - y1) * p}
        stroke={color}
        strokeWidth={2.5}
        strokeDasharray="7 7"
        opacity={0.75}
      />
      <circle cx={x2} cy={y2} r={6 * p} fill={color} />
    </svg>
  );
};
