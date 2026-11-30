import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT, MONO, SHADOW, clamp01, ease } from "../theme";
import { Backdrop, ChapterMark, Chip, Dot, Reveal } from "../components/ui";
import { LiveClip } from "../components/live";

const Btn: React.FC<{ children: React.ReactNode; bg?: string; fg?: string }> = ({
  children,
  bg = C.amber,
  fg = "#2A1B02",
}) => (
  <div
    style={{
      display: "inline-flex", alignItems: "center", justifyContent: "center",
      height: 52, padding: "0 26px", borderRadius: 10, background: bg, color: fg,
      fontFamily: FONT, fontSize: 22, fontWeight: 700, whiteSpace: "nowrap",
    }}
  >
    {children}
  </div>
);

const Field: React.FC<{ label: string; value: string; accent?: string }> = ({ label, value, accent = C.ink }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "14px 0", borderBottom: `1px solid ${C.creamLine}` }}>
    <span style={{ fontFamily: FONT, fontSize: 24, color: C.muted }}>{label}</span>
    <span style={{ fontFamily: MONO, fontSize: 24, fontWeight: 700, color: accent }}>{value}</span>
  </div>
);

const Window: React.FC<{ title: string; hint?: string; accent: string; children: React.ReactNode }> = ({
  title, hint, accent, children,
}) => (
  <div style={{ background: C.paper, border: `1.5px solid ${C.creamLine}`, borderRadius: 22, boxShadow: SHADOW.lift, overflow: "hidden" }}>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "18px 26px", borderBottom: `1.5px solid ${C.creamLine}`, background: "rgba(26,26,26,0.012)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Dot color={accent} size={10} />
        <span style={{ fontFamily: FONT, fontSize: 22, fontWeight: 700, letterSpacing: 2.4, textTransform: "uppercase", color: C.inkSoft }}>{title}</span>
      </div>
      {hint ? <span style={{ fontFamily: MONO, fontSize: 20, color: C.faint }}>{hint}</span> : null}
    </div>
    {children}
  </div>
);

/**
 * Chapter 5 — beat boundaries are locked to the re-voiced audio
 * (see S5_BEATS in timeline.ts), so every card appears on the exact
 * spoken phrase instead of drifting ahead of the narration.
 */
export const Scene5: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // times come from S5_BEATS: 0 / 17.2 / 21.7 / 27.2
  const b1 = clamp01((t - 0.6) / 0.6) * (1 - clamp01((t - 16.6) / 0.5));
  const b2 = clamp01((t - 17.2) / 0.6) * (1 - clamp01((t - 21.1) / 0.5));
  const b3 = clamp01((t - 21.7) / 0.6) * (1 - clamp01((t - 26.6) / 0.5));
  const b4 = clamp01((t - 27.2) / 0.6);

  return (
    <AbsoluteFill>
      <Backdrop frame={frame} fps={fps} accent={C.sky} />

      {/* ── beat 1: real Firebase cloud fallback (live capture) ── */}
      <div style={{ opacity: b1, transform: `translateY(${(1 - b1) * 18}px)` }}>
        <LiveClip src="recordings/live_firebase.mp4" durationSec={16.4} x={90} y={68} width={2380} height={1338} url="127.0.0.1:5173  ·  local build" />
      </div>

      {/* ── beat 2: browser WASM ── */}
      <div style={{ position: "absolute", left: 170, top: 250, width: 1400, opacity: b2, transform: `translateY(${(1 - b2) * 22}px)` }}>
        <Window title="Open a local folder" hint="experimental" accent={C.amber}>
          <div style={{ padding: "30px 34px 34px" }}>
            <div style={{ fontFamily: FONT, fontSize: 27, color: C.inkSoft, lineHeight: 1.5, maxWidth: 1220 }}>
              Parsed in this browser with <b>Tree-sitter compiled to WebAssembly</b>. No file is uploaded, and the server is never told the folder's name.
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 28 }}>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 12, height: 56, padding: "0 28px", border: `1.5px solid ${C.creamLine}`, borderRadius: 10, fontFamily: FONT, fontSize: 23, fontWeight: 600, color: C.ink }}>
                📁 Choose a folder
              </div>
              <Chip bg="rgba(16,185,129,0.10)" color={C.emeraldDeep} style={{ fontSize: 22 }}>0 B uploaded</Chip>
            </div>
          </div>
        </Window>
      </div>

      {/* ── beat 3: 3-hop impact ── */}
      <div style={{ position: "absolute", left: 170, top: 240, width: 1480, opacity: b3, transform: `translateY(${(1 - b3) * 22}px)` }}>
        <Window title="What-if impact" hint="depth 3 · 3-hop blast radius" accent={C.red}>
          <div style={{ padding: "24px 34px 32px" }}>
            <div style={{ fontFamily: MONO, fontSize: 24, fontWeight: 700, color: C.ink, background: "rgba(26,26,26,0.05)", padding: "10px 20px", borderRadius: 10, display: "inline-block" }}>
              backend/graph_builder.py
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 26, margin: "20px 0 18px" }}>
              <span style={{ fontFamily: MONO, fontSize: 26, fontWeight: 700, color: C.red, background: "rgba(220,38,38,0.10)", padding: "8px 18px", borderRadius: 8 }}>
                CRITICAL · 10/10
              </span>
              <span style={{ fontFamily: FONT, fontSize: 26, color: C.muted }}>59 impacted</span>
            </div>
            <div style={{ display: "flex", gap: 16 }}>
              {[
                { k: "Direct callers", v: "25" },
                { k: "Transitive", v: "34" },
                { k: "Hops", v: "3" },
                { k: "Test gaps", v: "51" },
                { k: "Score", v: "228 pts" },
              ].map((s) => (
                <div key={s.k} style={{ flex: 1, padding: "18px 20px", borderRadius: 14, background: "rgba(26,26,26,0.03)", border: `1px solid ${C.creamLine}` }}>
                  <div style={{ fontFamily: MONO, fontSize: 34, fontWeight: 700, color: C.ink }}>{s.v}</div>
                  <div style={{ fontFamily: FONT, fontSize: 20, color: C.muted, marginTop: 6 }}>{s.k}</div>
                </div>
              ))}
            </div>
          </div>
        </Window>
      </div>

      {/* ── beat 4: student onboarding ── */}
      <div style={{ position: "absolute", left: 170, top: 250, width: 1400, opacity: b4, transform: `translateY(${(1 - b4) * 22}px)` }}>
        <Window title="Student" hint="Curriculum V2.7" accent={C.emerald}>
          <div style={{ padding: "26px 34px 32px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <span style={{ fontFamily: FONT, fontSize: 26, fontWeight: 600, color: C.inkSoft }}>Topological Curriculum Progress</span>
              <Chip bg="rgba(16,185,129,0.10)" color={C.emeraldDeep} style={{ fontSize: 21 }}>48.1 edges ordered</Chip>
            </div>
            {["L1 · Foundations & Leaf Utilities", "L2 · Core Domain Models", "L3 · Application Services", "L4 · Public APIs & Entrypoints"].map((l, i) => (
              <div key={l} style={{ display: "flex", alignItems: "center", gap: 16, padding: "14px 18px", marginBottom: 10, borderRadius: 12, background: i === 0 ? "rgba(16,185,129,0.08)" : "rgba(26,26,26,0.025)", border: `1px solid ${i === 0 ? C.emerald + "44" : C.creamLine}`, fontFamily: FONT, fontSize: 24, color: i === 0 ? C.emeraldDeep : C.inkSoft, fontWeight: i === 0 ? 600 : 400 }}>
                <span style={{ fontFamily: MONO, fontSize: 20, color: C.faint }}>{i + 1}</span>
                {l}
              </div>
            ))}
            <div style={{ display: "flex", gap: 12, marginTop: 20 }}>
              <Btn bg={C.emerald + "18"} fg={C.emeraldDeep}>Get Hybrid Hint</Btn>
              <Btn bg="rgba(26,26,26,0.05)" fg={C.inkSoft}>Verify with AST Graph</Btn>
            </div>
          </div>
        </Window>
      </div>

      {/* right-hand beat labels */}
      <div style={{ position: "absolute", left: 1800, top: 300, width: 620 }}>
        {[
          { p: b1, k: "01", t: "Cloud fallback", d: "Firebase AI Logic · App Check" },
          { p: b2, k: "02", t: "Browser WASM", d: "Tree-sitter parses local folders" },
          { p: b3, k: "03", t: "3-hop impact", d: "Blast radius scored pre-commit" },
          { p: b4, k: "04", t: "Student onboarding", d: "Topological curriculum" },
        ].map((x) => (
          <div key={x.k} style={{ opacity: x.p, marginBottom: 26 }}>
            <div style={{ fontFamily: MONO, fontSize: 20, fontWeight: 700, color: C.sky, letterSpacing: 2 }}>{x.k}</div>
            <div style={{ fontFamily: FONT, fontSize: 42, fontWeight: 700, color: C.ink, letterSpacing: -0.8, marginTop: 8 }}>{x.t}</div>
            <div style={{ fontFamily: FONT, fontSize: 25, color: C.muted, marginTop: 8 }}>{x.d}</div>
          </div>
        ))}
      </div>

      <ChapterMark
        frame={frame}
        fps={fps}
        chapter={5}
        title="Cloud Fallback · WASM · Impact"
        subtitle="Firebase AI Logic · in-browser parsing · 3-hop blast radius"
        accent={C.sky}
        at={0.5}
        out={31.4}
      />
    </AbsoluteFill>
  );
};
