import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig, Img, staticFile } from "remotion";
import { C, FONT, MONO, SHADOW, clamp01, ease } from "../theme";
import { Backdrop, ChapterMark, Chip, Dot, Reveal } from "../components/ui";
import { LiveClip } from "../components/live";

/* ── real values captured from the live run ───────────────────────── */
const QUESTION = "Which file builds the NetworkX DiGraph in this repo? Cite the exact file and line numbers.";
const CITED = "backend/graph_builder.py:1-15";
const SYMBOL = "assemble_graph(facts: Mapping[str, FileFacts], root: str | Path | None = None,)";
const BADGE = { device: "ON-DEVICE (Gemini Nano)", bytes: "0 B uploaded", ms: "95922ms", compression: "99.97% AST compressed" };

const CODE = [
  { n: 1, t: '"""' },
  { n: 2, t: "graph_builder.py" },
  { n: 3, t: "Builds RepoScope's code graph from a directory on disk." },
  { n: 5, t: "Milestone 1.1 — Tree-sitter polyglot parsing." },
  { n: 6, t: "Milestone 6.2 — Caching & Incremental Indexing" },
  { n: 8, t: "The module has two stages, and the split is the point:" },
];

const Pill: React.FC<{ label: string; hl?: boolean }> = ({ label, hl }) => (
  <span
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: 8,
      padding: "2px 12px",
      borderRadius: 7,
      background: hl ? "rgba(16,185,129,0.14)" : "rgba(26,26,26,0.05)",
      border: `1px solid ${hl ? "rgba(16,185,129,0.45)" : "rgba(26,26,26,0.10)"}`,
      fontFamily: MONO,
      fontSize: 26,
      color: hl ? C.emeraldDeep : C.inkSoft,
      whiteSpace: "nowrap",
    }}
  >
    {hl ? <span style={{ color: C.emerald, fontSize: 22 }}>◉</span> : null}
    {label}
  </span>
);

export const Scene3: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const wide = 1 - clamp01((t - 19.2) / 0.8);
  const chatIn = ease.outExpo(clamp01((t - 19.8) / 0.9)) * (1 - clamp01((t - 26.2) / 0.7));
  const hoverIn = ease.outExpo(clamp01((t - 26.5) / 0.8));
  const badgeIn = ease.outExpo(clamp01((t - 23.0) / 0.7));

  return (
    <AbsoluteFill>
      <Backdrop frame={frame} fps={fps} accent={C.emerald} />

      {/* ── wide app plate ── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: wide * 0.96,
          transform: `scale(${1 + (1 - wide) * 0.02})`,
        }}
      >
        <LiveClip
          src="recordings/live_nano_query.mp4"
          startFrom={0}
          durationSec={20}
          x={90}
          y={68}
          width={2380}
          height={1338}
          url="127.0.0.1:5173  ·  local build"
        />
      </div>

      {/* lower-third scrim */}
      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 340,
          background: `linear-gradient(180deg, rgba(250,247,240,0) 0%, rgba(250,247,240,0.9) 48%, ${C.cream} 100%)`,
          opacity: wide,
        }}
      />

      {/* ── crisp chat close-up ── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: chatIn,
          transform: `translateY(${(1 - chatIn) * 30}px)`,
        }}
      >
        {/* question */}
        <div style={{ position: "absolute", right: 170, top: 250, maxWidth: 1380 }}>
          <div
            style={{
              background: C.paper,
              border: `1.5px solid ${C.creamLine}`,
              borderRadius: 22,
              borderBottomRightRadius: 6,
              padding: "30px 40px",
              boxShadow: SHADOW.card,
              fontFamily: FONT,
              fontSize: 38,
              lineHeight: 1.35,
              color: C.ink,
            }}
          >
            {QUESTION}
          </div>
        </div>

        {/* answer */}
        <div style={{ position: "absolute", left: 150, top: 470, maxWidth: 1580 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 16 }}>
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: "50%",
                background: "rgba(16,185,129,0.14)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                border: `1.5px solid ${C.emerald}55`,
              }}
            >
              <div style={{ width: 12, height: 12, borderRadius: "50%", background: C.emerald }} />
            </div>
            <span style={{ fontFamily: FONT, fontSize: 26, fontWeight: 700, letterSpacing: 2.4, color: C.muted, textTransform: "uppercase" }}>
              RepoScope
            </span>
            <span style={{ fontFamily: MONO, fontSize: 24, color: C.faint }}>04:14 PM</span>
          </div>

          <div
            style={{
              background: C.paper,
              border: `1.5px solid ${C.creamLine}`,
              borderRadius: 22,
              borderTopLeftRadius: 6,
              padding: "34px 42px",
              boxShadow: SHADOW.card,
              fontFamily: FONT,
              fontSize: 34,
              lineHeight: 1.5,
              color: C.inkSoft,
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
              <span>The file</span>
              <Pill label="backend/graph_builder.py" />
              <span>::</span>
              <Pill label={SYMBOL} />
              <span>builds the NetworkX DiGraph.</span>
            </div>
            <div style={{ marginTop: 16 }}>
              The AST-verified location is{" "}
              <span style={{ display: "inline-flex", verticalAlign: "middle", margin: "0 4px" }}>
                <Pill label={CITED} hl />
              </span>
              at{" "}
              <span style={{ display: "inline-flex", verticalAlign: "middle", margin: "0 4px" }}>
                <Pill label="assemble_graph · backend" />
              </span>
            </div>
          </div>

          {/* telemetry badge */}
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 18,
              marginTop: 22,
              padding: "12px 24px",
              borderRadius: 999,
              background: "rgba(16,185,129,0.10)",
              border: `1.5px solid ${C.emerald}44`,
              opacity: badgeIn,
              transform: `translateY(${(1 - badgeIn) * 12}px)`,
            }}
          >
            <Dot color={C.emerald} size={11} />
            <span style={{ fontFamily: MONO, fontSize: 23, fontWeight: 700, color: C.emeraldDeep, letterSpacing: 0.4 }}>
              {BADGE.device}
            </span>
            <span style={{ fontFamily: MONO, fontSize: 23, color: C.inkSoft }}>·</span>
            <span style={{ fontFamily: MONO, fontSize: 23, fontWeight: 700, color: C.emeraldDeep }}>{BADGE.bytes}</span>
            <span style={{ fontFamily: MONO, fontSize: 23, color: C.inkSoft }}>·</span>
            <span style={{ fontFamily: MONO, fontSize: 23, color: C.muted }}>{BADGE.ms}</span>
            <span style={{ fontFamily: MONO, fontSize: 23, color: C.inkSoft }}>·</span>
            <span style={{ fontFamily: MONO, fontSize: 23, color: C.muted }}>{BADGE.compression}</span>
          </div>
        </div>

        {/* right column — proof points */}
        <div style={{ position: "absolute", right: 170, top: 520, width: 560, textAlign: "left" }}>
          <Reveal frame={frame} fps={fps} at={16.4} y={16}>
            <div
              style={{
                fontFamily: FONT,
                fontSize: 22,
                fontWeight: 700,
                letterSpacing: 3.2,
                textTransform: "uppercase",
                color: C.muted,
                marginBottom: 22,
              }}
            >
              Why it's different
            </div>
          </Reveal>
          {[
            { t: "0 bytes uploaded", d: "The prompt and the answer stay in the tab.", c: C.emerald },
            { t: "On-device inference", d: "Chrome Gemini Nano, running on the CPU.", c: C.emeraldDeep },
            { t: "AST-verified citations", d: "Every file and line is checked, never guessed.", c: C.skyDeep },
          ].map((row, i) => (
            <Reveal key={row.t} frame={frame} fps={fps} at={17.0 + i * 0.75} y={16}>
              <div style={{ display: "flex", gap: 16, marginBottom: 26 }}>
                <div style={{ width: 4, borderRadius: 2, background: row.c, marginTop: 4, marginBottom: 4 }} />
                <div>
                  <div style={{ fontFamily: FONT, fontSize: 30, fontWeight: 700, color: C.ink, letterSpacing: -0.4 }}>
                    {row.t}
                  </div>
                  <div style={{ fontFamily: FONT, fontSize: 24, color: C.muted, marginTop: 6, lineHeight: 1.4 }}>
                    {row.d}
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>

      {/* ── hover card close-up ── */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          opacity: hoverIn,
          transform: `translateY(${(1 - hoverIn) * 26}px) scale(${0.985 + hoverIn * 0.015})`,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 210,
            top: 300,
            width: 1500,
            borderRadius: 18,
            background: C.paper,
            border: `1.5px solid ${C.creamLine}`,
            boxShadow: SHADOW.lift,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "18px 24px",
              borderBottom: `1.5px solid ${C.creamLine}`,
              background: "rgba(26,26,26,0.015)",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <span style={{ color: C.red, fontSize: 26 }}>◧</span>
              <span style={{ fontFamily: FONT, fontSize: 27, fontWeight: 600, color: C.ink }}>{CITED}</span>
            </div>
            <span
              style={{
                fontFamily: MONO,
                fontSize: 21,
                fontWeight: 700,
                letterSpacing: 1,
                color: C.emeraldDeep,
                background: C.emerald,
                padding: "5px 14px",
                borderRadius: 7,
              }}
            >
              100% VERIFIED
            </span>
          </div>

          <div style={{ padding: "20px 24px 8px", fontFamily: MONO, fontSize: 24, color: C.muted, lineHeight: 1.6 }}>
            <div>Node: file:backend/graph_builder.py</div>
            <div>Reason: File Only</div>
          </div>

          <div style={{ margin: "14px 24px 24px", borderRadius: 10, border: `1px solid ${C.creamLine}`, background: "#FBF8F1", overflow: "hidden" }}>
            {CODE.map((l) => (
              <div key={l.n} style={{ display: "flex", gap: 20, padding: "5px 18px", fontFamily: MONO, fontSize: 23 }}>
                <span style={{ color: C.faint, width: 26, textAlign: "right", flexShrink: 0 }}>{l.n}</span>
                <span style={{ color: C.inkSoft, whiteSpace: "pre" }}>{l.t}</span>
              </div>
            ))}
          </div>
        </div>

        <div style={{ position: "absolute", left: 1780, top: 470, width: 620 }}>
          <Reveal frame={frame} fps={fps} at={23.4} y={18}>
            <div style={{ fontFamily: FONT, fontSize: 40, fontWeight: 700, color: C.ink, lineHeight: 1.2 }}>
              Every citation is
              <br />
              checked against the AST.
            </div>
          </Reveal>
          <Reveal frame={frame} fps={fps} at={24.6} y={18}>
            <div style={{ fontFamily: FONT, fontSize: 27, color: C.muted, marginTop: 20, lineHeight: 1.45 }}>
              The portal card resolves the real file and line range, so a hallucinated path can never pass.
            </div>
          </Reveal>
        </div>
      </div>

      <ChapterMark
        frame={frame}
        fps={fps}
        chapter={3}
        title="On-Device Gemini Nano"
        subtitle="Auto Hybrid · Firebase AI Logic · 0 B uploaded"
        accent={C.emerald}
        at={0.5}
        out={wide < 0.3 ? 31.4 : undefined}
      />
    </AbsoluteFill>
  );
};
