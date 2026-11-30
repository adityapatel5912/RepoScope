import React from "react";
import { spring, useCurrentFrame, useVideoConfig } from "remotion";
import { F, T } from "../theme";

/** Eyebrow tag: JetBrains Mono 600, 16px, tracking 4px, UPPERCASE, #F0503C (§8.1). */
export const Eyebrow: React.FC<{
  children: React.ReactNode;
  delay?: number;
}> = ({ children, delay = 0 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({
    frame: frame - delay,
    fps,
    config: { damping: 20, stiffness: 240, mass: 0.7 },
  });

  return (
    <div
      style={{
        fontFamily: F.mono,
        fontSize: 16,
        fontWeight: 600,
        letterSpacing: 4,
        textTransform: "uppercase",
        color: T.coral,
        opacity: p,
        transform: `translateY(${(1 - p) * 10}px)`,
        marginBottom: 18,
      }}
    >
      {children}
    </div>
  );
};

/**
 * Staggered word reveal headline: Inter 700, 64px, line-height 1.06, -0.03em, #141414.
 * Word stagger: 3 frames apart, blur(8px)->0 + translateY(14px)->0 (§8.5).
 */
export const WordReveal: React.FC<{
  text: string;
  startFrame?: number;
  stagger?: number;
  fontSize?: number;
  color?: string;
  align?: "left" | "center";
}> = ({
  text,
  startFrame = 2,
  stagger = 3,
  fontSize = 64,
  color = T.ink,
  align = "left",
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = text.split(" ");

  return (
    <div
      style={{
        fontFamily: F.ui,
        fontSize,
        fontWeight: 700,
        lineHeight: 1.06,
        letterSpacing: "-0.03em",
        color,
        display: "flex",
        flexWrap: "wrap",
        justifyContent: align === "center" ? "center" : "flex-start",
        columnGap: "0.26em",
        rowGap: "0.06em",
      }}
    >
      {words.map((word, idx) => {
        const p = spring({
          frame: frame - (startFrame + idx * stagger),
          fps,
          config: { damping: 22, stiffness: 260, mass: 0.6 },
        });
        const blur = (1 - p) * 8;
        const dy = (1 - p) * 14;
        return (
          <span
            key={`${idx}-${word}`}
            style={{
              display: "inline-block",
              opacity: p,
              transform: `translateY(${dy}px)`,
              filter: blur > 0.15 ? `blur(${blur.toFixed(2)}px)` : undefined,
            }}
          >
            {word}
          </span>
        );
      })}
    </div>
  );
};

/** Subline: Inter 400, 28px, line-height 1.4, #6B655B (§8.1). */
export const Subline: React.FC<{
  children: React.ReactNode;
  delay?: number;
  align?: "left" | "center";
  style?: React.CSSProperties;
}> = ({ children, delay = 14, align = "left", style }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({
    frame: frame - delay,
    fps,
    config: { damping: 20, stiffness: 220, mass: 0.8 },
  });

  return (
    <div
      style={{
        fontFamily: F.ui,
        fontSize: 28,
        fontWeight: 400,
        lineHeight: 1.4,
        color: "#6B655B",
        textAlign: align,
        opacity: p,
        transform: `translateY(${(1 - p) * 12}px)`,
        marginTop: 22,
        ...style,
      }}
    >
      {children}
    </div>
  );
};
