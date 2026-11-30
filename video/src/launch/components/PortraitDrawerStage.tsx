import React from "react";
import { OffthreadVideo, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { F, SHADOW, T } from "../theme";

export type DetailCard = {
  eyebrow: string;
  value: string;
  sub: string;
  highlight?: boolean;
};

/**
 * Dedicated split container inside the 1100px right stage for portrait inspector
 * recordings (Impact, Student, Security), keeping native portrait proportions.
 */
export const PortraitDrawerStage: React.FC<{
  src: string;
  srcWidth: number;
  srcHeight: number;
  panelTitle: string;
  playbackRate?: number;
  cards: DetailCard[];
}> = ({ src, srcWidth, srcHeight, panelTitle, playbackRate = 1, cards }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const enter = spring({
    frame,
    fps,
    config: { damping: 18, stiffness: 220, mass: 0.8 },
  });

  // Fit cleanly inside the 960px vertical safe band with 44px drawer header
  const maxDrawerH = 850;
  const maxDrawerW = 530;
  const ratio = srcWidth / srcHeight;
  let viewH = maxDrawerH;
  let viewW = Math.round(viewH * ratio);
  if (viewW > maxDrawerW) {
    viewW = maxDrawerW;
    viewH = Math.round(viewW / ratio);
  }
  const gap = 32;
  const sideW = 1100 - viewW - gap;

  return (
    <div
      style={{
        width: 1100,
        display: "flex",
        alignItems: "center",
        gap,
        opacity: enter,
        transform: `translateY(${(1 - enter) * 14}px)`,
      }}
    >
      {/* Left: Portrait Inspector Frame */}
      <div
        style={{
          width: viewW,
          borderRadius: 24,
          overflow: "hidden",
          backgroundColor: T.surface,
          border: `1.5px solid ${T.hairline}`,
          boxShadow: SHADOW.ambient,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            height: 44,
            backgroundColor: T.subtle,
            borderBottom: `1.5px solid ${T.hairline}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 18px",
          }}
        >
          <span
            style={{
              fontFamily: F.mono,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: 1.8,
              textTransform: "uppercase",
              color: T.ink2,
            }}
          >
            {panelTitle}
          </span>
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: 99,
              backgroundColor: T.coral,
            }}
          />
        </div>
        <div style={{ width: viewW, height: viewH, backgroundColor: T.surface }}>
          <OffthreadVideo
            src={staticFile(src)}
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

      {/* Right: Companion Structured Evidence Column */}
      <div
        style={{
          width: sideW,
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        {cards.map((card, i) => {
          const cp = spring({
            frame: frame - (6 + i * 8),
            fps,
            config: { damping: 20, stiffness: 220, mass: 0.7 },
          });
          return (
            <div
              key={card.eyebrow}
              style={{
                backgroundColor: T.surface,
                border: `1.5px solid ${card.highlight ? T.coral : T.hairline}`,
                borderRadius: 18,
                padding: 28,
                boxShadow: SHADOW.ambient,
                opacity: cp,
                transform: `translateX(${(1 - cp) * 18}px)`,
              }}
            >
              <div
                style={{
                  fontFamily: F.mono,
                  fontSize: 15,
                  fontWeight: 600,
                  letterSpacing: 2.5,
                  textTransform: "uppercase",
                  color: card.highlight ? T.coral : T.muted,
                  marginBottom: 10,
                }}
              >
                {card.eyebrow}
              </div>
              <div
                style={{
                  fontFamily: F.ui,
                  fontSize: 30,
                  fontWeight: 700,
                  letterSpacing: "-0.02em",
                  color: T.ink,
                  lineHeight: 1.15,
                }}
              >
                {card.value}
              </div>
              <div
                style={{
                  fontFamily: F.mono,
                  fontSize: 18,
                  fontWeight: 400,
                  color: T.muted,
                  marginTop: 10,
                  lineHeight: 1.4,
                }}
              >
                {card.sub}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
