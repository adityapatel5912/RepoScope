import React from "react";
import { C, FONT, MONO, SHADOW } from "../theme";

/** RepoScope mark — graph node cluster inside a scope ring. */
export const Logomark: React.FC<{ size?: number; color?: string; accent?: string; ring?: string }> = ({
  size = 64,
  color = C.ink,
  accent = C.emerald,
  ring = C.creamLine,
}) => (
  <svg width={size} height={size} viewBox="0 0 64 64" style={{ display: "block" }}>
    <circle cx="32" cy="32" r="29" fill="none" stroke={ring} strokeWidth="2" />
    <circle cx="32" cy="32" r="29" fill="none" stroke={accent} strokeWidth="2" strokeDasharray="34 148" strokeLinecap="round" />
    <line x1="32" y1="22" x2="21" y2="41" stroke={color} strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
    <line x1="32" y1="22" x2="43" y2="41" stroke={color} strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
    <line x1="21" y1="41" x2="43" y2="41" stroke={color} strokeWidth="2.4" strokeLinecap="round" opacity="0.55" />
    <circle cx="32" cy="22" r="4.6" fill={accent} />
    <circle cx="21" cy="41" r="3.8" fill={color} />
    <circle cx="43" cy="41" r="3.8" fill={color} />
  </svg>
);

export const Wordmark: React.FC<{ size?: number; sub?: boolean; color?: string }> = ({
  size = 52,
  sub = true,
  color = C.ink,
}) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.32 }}>
    <Logomark size={size * 1.12} color={color} />
    <div>
      <div
        style={{
          fontFamily: FONT,
          fontSize: size,
          fontWeight: 700,
          letterSpacing: -size * 0.032,
          color,
          lineHeight: 1,
        }}
      >
        RepoScope
      </div>
      {sub ? (
        <div
          style={{
            fontFamily: FONT,
            fontSize: size * 0.245,
            fontWeight: 600,
            letterSpacing: size * 0.055,
            color: C.faint,
            marginTop: size * 0.14,
            textTransform: "uppercase",
          }}
        >
          Repo Intelligence
        </div>
      ) : null}
    </div>
  </div>
);

/** Reusable "verified metric" tile. */
export const Metric: React.FC<{
  value: string;
  label: string;
  accent?: string;
  width?: number;
}> = ({ value, label, accent = C.ink, width = 300 }) => (
  <div
    style={{
      width,
      padding: "34px 34px 30px",
      borderRadius: 20,
      background: C.paper,
      border: `1.5px solid ${C.creamLine}`,
      boxShadow: SHADOW.card,
    }}
  >
    <div
      style={{
        fontFamily: FONT,
        fontSize: 62,
        fontWeight: 700,
        letterSpacing: -1.6,
        color: accent,
        lineHeight: 1,
      }}
    >
      {value}
    </div>
    <div
      style={{
        fontFamily: FONT,
        fontSize: 25,
        fontWeight: 500,
        color: C.muted,
        marginTop: 14,
        lineHeight: 1.3,
      }}
    >
      {label}
    </div>
  </div>
);

export const UrlPill: React.FC<{ children: React.ReactNode; icon?: React.ReactNode }> = ({
  children,
  icon,
}) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 16,
      padding: "16px 28px",
      borderRadius: 999,
      background: C.paper,
      border: `1.5px solid ${C.creamLine}`,
      boxShadow: SHADOW.card,
      fontFamily: MONO,
      fontSize: 27,
      color: C.inkSoft,
      whiteSpace: "nowrap",
    }}
  >
    {icon}
    {children}
  </div>
);
