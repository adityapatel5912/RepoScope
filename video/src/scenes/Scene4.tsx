import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, Img, staticFile, interpolate } from "remotion";
import { C, FONT, MONO, SHADOW, clamp01, ease } from "../theme";
import { Backdrop, ChapterMark, Chip, Dot, Reveal } from "../components/ui";
import { LiveClip } from "../components/live";

const Callout: React.FC<{
  frame: number;
  fps: number;
  at: number;
  x: number;
  y: number;
  label: string;
  value?: string;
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
        transform: `translateY(${(1 - p) * 14}px)`,
        display: "flex",
        alignItems: "center",
        gap: 16,
        padding: "14px 24px",
        borderRadius: 14,
        background: "rgba(255,255,255,0.97)",
        border: `1.5px solid ${accent}55`,
        boxShadow: SHADOW.lift,
      }}
    >
      <div style={{ width: 5, height: 34, borderRadius: 3, background: accent }} />
      {value ? (
        <div style={{ fontFamily: MONO, fontSize: 30, fontWeight: 700, color: C.ink }}>{value}</div>
      ) : null}
      <div style={{ fontFamily: FONT, fontSize: 23, color: C.muted, maxWidth: 420, lineHeight: 1.3 }}>{label}</div>
    </div>
  );
};

export const Scene4: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const toExplain = clamp01((t - 12.0) / 0.9);
  const push = ease.inOut(clamp01(t / 12.0));

  return (
    <AbsoluteFill>
      <Backdrop frame={frame} fps={fps} accent={C.red} />

      {/* ── beat 1: findings ── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: 1 - toExplain,
          transform: `scale(${1 + push * 0.03})`,
          transformOrigin: "22% 30%",
        }}
      >
        <LiveClip
          src="recordings/live_security.mp4"
          durationSec={12}
          x={90}
          y={68}
          width={2380}
          height={1338}
          url="127.0.0.1:5173  ·  local build"
        />
      </div>

      <div style={{ opacity: 1 - toExplain }}>
        <Callout frame={frame} fps={fps} at={2.0} x={1180} y={196} label="6 engines · static, fully offline" value="59 findings" accent={C.red} />
        <Callout frame={frame} fps={fps} at={3.6} x={1180} y={310} label="Critical and High lead the queue" value="11 + 37" accent={C.amber} />
        <Callout frame={frame} fps={fps} at={5.4} x={1180} y={424} label="Taint Flow · Secrets · Injections · Config · Auth Bypass" value="5 classes" accent={C.sky} />
      </div>

      {/* ── beat 2: local triage ── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: toExplain,
          transform: `scale(${1 + (1 - toExplain) * 0.03})`,
          transformOrigin: "18% 34%",
        }}
      >
        <Img
          src={staticFile("shots/s4_explain.png")}
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </div>

      <div style={{ opacity: toExplain }}>
        <div
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            bottom: 0,
            width: 1060,
            background: `linear-gradient(270deg, ${C.cream} 0%, rgba(250,247,240,0.98) 46%, rgba(250,247,240,0) 100%)`,
          }}
        />
        <div style={{ position: "absolute", right: 150, top: 250, width: 760 }}>
          <Reveal frame={frame} fps={fps} at={9.6} y={18}>
            <div style={{ fontFamily: MONO, fontSize: 21, fontWeight: 700, letterSpacing: 3, color: C.emerald, textTransform: "uppercase" }}>
              Local triage
            </div>
          </Reveal>
          <Reveal frame={frame} fps={fps} at={10.0} y={18}>
            <div style={{ fontFamily: FONT, fontSize: 52, fontWeight: 700, letterSpacing: -1.2, color: C.ink, lineHeight: 1.14, marginTop: 14 }}>
              Triage runs
              <br />
              on your machine.
            </div>
          </Reveal>
          <Reveal frame={frame} fps={fps} at={11.4} y={18}>
            <div style={{ fontFamily: FONT, fontSize: 26, color: C.muted, marginTop: 22, lineHeight: 1.5 }}>
              <b style={{ color: C.inkSoft }}>Explain Locally</b> hands the finding to Gemini Nano in the tab — the explanation and remediation steps never reach a third party.
            </div>
          </Reveal>
          <Reveal frame={frame} fps={fps} at={13.2} y={18}>
            <div style={{ display: "flex", gap: 12, marginTop: 28 }}>
              <Chip bg="rgba(16,185,129,0.10)" color={C.emeraldDeep} style={{ fontSize: 22 }}>
                finding stays local
              </Chip>
              <Chip bg="rgba(26,26,26,0.05)" color={C.inkSoft} style={{ fontSize: 22 }}>
                OASIS SARIF 2.1
              </Chip>
            </div>
          </Reveal>
        </div>
      </div>

      {/* readable lower third */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 380,
          background: `linear-gradient(180deg, rgba(250,247,240,0) 0%, rgba(250,247,240,0.94) 44%, ${C.cream} 100%)`,
        }}
      />

      <ChapterMark
        frame={frame}
        fps={fps}
        chapter={4}
        title="6-Engine Security Suite"
        subtitle="Cross-file taint · secrets · injections — triaged locally"
        accent={C.red}
        at={0.5}
        out={19.4}
      />
    </AbsoluteFill>
  );
};
