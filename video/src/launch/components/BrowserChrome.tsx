import React from "react";
import { OffthreadVideo, staticFile } from "remotion";
import { F, SHADOW, T } from "../theme";

export type TelemetryChip = {
  label: string;
  accent?: "coral" | "green" | "gold" | "ink";
};

const CHIP_COLOR: Record<NonNullable<TelemetryChip["accent"]>, string> = {
  coral: T.coral,
  green: T.success,
  gold: T.goldDeep,
  ink: T.ink,
};

/**
 * Browser window frame for landscape & wide-drawer recordings (SPEC_v1_1.md §2, §8.4).
 * Computes exact viewport height from source dimensions so footage never crops or letterboxes.
 */
export const BrowserChrome: React.FC<{
  src: string;
  srcWidth: number;
  srcHeight: number;
  url: string;
  statusTag?: string;
  statusCoral?: boolean;
  playbackRate?: number;
  startFrom?: number;
  boxWidth?: number;
  backdropColor?: string;
  chips?: TelemetryChip[];
}> = ({
  src,
  srcWidth,
  srcHeight,
  url,
  statusTag = "LIVE",
  statusCoral = false,
  playbackRate = 1,
  startFrom = 0,
  boxWidth = 1100,
  backdropColor = T.surface,
  chips,
}) => {
  const chromeH = 44;
  const viewportH = Math.round((boxWidth * srcHeight) / srcWidth);

  return (
    <div style={{ width: boxWidth, display: "flex", flexDirection: "column", gap: 18 }}>
      <div
        style={{
          width: boxWidth,
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: backdropColor,
          border: `1.5px solid ${T.hairline}`,
          boxShadow: SHADOW.ambient,
        }}
      >
        {/* 44px chrome bar (#F8F3E7, 3 dots + URL pill) */}
        <div
          style={{
            height: chromeH,
            backgroundColor: T.subtle,
            borderBottom: `1.5px solid ${T.hairline}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 18px",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ width: 11, height: 11, borderRadius: 99, backgroundColor: "#E8837A" }} />
            <span style={{ width: 11, height: 11, borderRadius: 99, backgroundColor: "#E9BE6A" }} />
            <span style={{ width: 11, height: 11, borderRadius: 99, backgroundColor: "#8CC98A" }} />
          </div>

          <div
            style={{
              flex: 1,
              maxWidth: 680,
              height: 28,
              borderRadius: 8,
              backgroundColor: T.surface,
              border: `1px solid ${T.hairline}`,
              display: "flex",
              alignItems: "center",
              padding: "0 14px",
              fontFamily: F.mono,
              fontSize: 15,
              fontWeight: 500,
              color: T.ink2,
              overflow: "hidden",
              whiteSpace: "nowrap",
            }}
          >
            {url}
          </div>

          <div
            style={{
              fontFamily: F.mono,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: 1.5,
              color: statusCoral ? T.coral : T.muted,
              padding: "4px 10px",
              borderRadius: 99,
              border: `1px solid ${statusCoral ? T.coral : T.hairline}`,
              backgroundColor: statusCoral ? T.coralSoft : T.surface,
            }}
          >
            {statusTag}
          </div>
        </div>

        {/* Video viewport sized to exact aspect ratio */}
        <div
          style={{
            width: boxWidth,
            height: viewportH,
            position: "relative",
            overflow: "hidden",
            backgroundColor: backdropColor,
          }}
        >
          <OffthreadVideo
            src={staticFile(src)}
            startFrom={startFrom}
            playbackRate={playbackRate}
            muted
            style={{
              width: "100%",
              height: "100%",
              objectFit: "fill",
              display: "block",
            }}
          />
        </div>
      </div>

      {chips && chips.length > 0 ? (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
          {chips.map((c) => {
            const col = CHIP_COLOR[c.accent ?? "ink"];
            return (
              <div
                key={c.label}
                style={{
                  fontFamily: F.mono,
                  fontSize: 18,
                  fontWeight: 500,
                  color: col,
                  backgroundColor: T.surface,
                  border: `1.5px solid ${T.hairline}`,
                  boxShadow: SHADOW.chip,
                  borderRadius: 10,
                  padding: "10px 16px",
                }}
              >
                {c.label}
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
};
