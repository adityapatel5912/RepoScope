import React from "react";
import { OffthreadVideo, staticFile, useVideoConfig } from "remotion";
import { C, FONT, MONO, SHADOW } from "../theme";

/**
 * A real Chrome screen recording (1920×1080, captured at 60 fps from the
 * local app) presented inside a browser window card.
 *
 * The card keeps the footage at (near) native scale instead of blowing a
 * 1080p capture up to 1440p, so text stays legible.
 */
export const LiveClip: React.FC<{
  src: string;
  /** start offset inside the source, seconds */
  startFrom?: number;
  /** seconds of source to play; omit to play to the end */
  durationSec?: number;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  url?: string;
  /** playback rate; the capture is already speed-baked, so usually 1 */
  rate?: number;
  muted?: boolean;
  /** hide the browser chrome (for cropped evidence strips) */
  bare?: boolean;
  style?: React.CSSProperties;
}> = ({
  src,
  startFrom = 0,
  durationSec,
  x = 160,
  y = 90,
  width = 2240,
  height = 1260,
  url = "127.0.0.1:5173",
  rate = 1,
  muted = true,
  bare = false,
  style,
}) => {
  const { fps } = useVideoConfig();
  return (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width,
      height,
      borderRadius: 22,
      overflow: "hidden",
      background: C.paper,
      border: `1.5px solid ${C.creamLine}`,
      boxShadow: SHADOW.deep,
      ...style,
    }}
  >
    {/* browser chrome */}
    {bare ? null : (
      <div
        style={{
          height: 54,
          display: "flex",
          alignItems: "center",
          gap: 14,
          padding: "0 22px",
          background: "#F2EDE3",
          borderBottom: `1px solid ${C.creamLine}`,
        }}
      >
        <div style={{ display: "flex", gap: 8 }}>
          {["#E8837A", "#E9BE6A", "#8CC98A"].map((c) => (
            <span key={c} style={{ width: 13, height: 13, borderRadius: "50%", background: c, opacity: 0.85 }} />
          ))}
        </div>
        <div
          style={{
            flex: 1,
            height: 32,
            borderRadius: 8,
            background: C.paper,
            border: `1px solid ${C.creamLine}`,
            display: "flex",
            alignItems: "center",
            padding: "0 16px",
            fontFamily: MONO,
            fontSize: 19,
            color: C.muted,
            gap: 10,
          }}
        >
          <span style={{ color: C.emerald, fontSize: 16 }}>▣</span>
          {url}
        </div>
        <span style={{ fontFamily: FONT, fontSize: 17, fontWeight: 600, color: C.faint, letterSpacing: 1 }}>
          LIVE
        </span>
      </div>
    )}

    <OffthreadVideo
      src={staticFile(src)}
      startFrom={Math.round(startFrom * fps)}
      durationInFrames={durationSec ? Math.round(durationSec * fps) : undefined}
      playbackRate={rate}
      muted={muted}
      style={{ width: "100%", height: bare ? "100%" : "calc(100% - 54px)", objectFit: "cover" }}
    />
  </div>
  );
};
