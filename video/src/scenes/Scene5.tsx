import React from "react";
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from "remotion";
import { C, FONT, MONO, SHADOW, clamp01, ease } from "../theme";
import { Backdrop, ChapterMark, Chip, Dot, Reveal } from "../components/ui";

const Btn: React.FC<{ children: React.ReactNode; bg?: string; fg?: string; w?: number }> = ({
  children,
  bg = C.amber,
  fg = "#2A1B02",
  w,
}) => (
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      height: 52,
      width: w,
      padding: "0 26px",
      borderRadius: 10,
      background: bg,
      color: fg,
      fontFamily: FONT,
      fontSize: 22,
      fontWeight: 700,
      whiteSpace: "nowrap",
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

const Window: React.FC<{
  title: string;
  hint?: string;
  accent: string;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ title, hint, accent, children, style }) => (
  <div
    style={{
      background: C.paper,
      border: `1.5px solid ${C.creamLine}`,
      borderRadius: 22,
      boxShadow: SHADOW.lift,
      overflow: "hidden",
      ...style,
    }}
  >
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "18px 26px",
        borderBottom: `1.5px solid ${C.creamLine}`,
        background: "rgba(26,26,26,0.012)",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <Dot color={accent} size={10} />
        <span style={{ fontFamily: FONT, fontSize: 22, fontWeight: 700, letterSpacing: 2.4, textTransform: "uppercase", color: C.inkSoft }}>
          {title}
        </span>
      </div>
      {hint ? <span style={{ fontFamily: MONO, fontSize: 20, color: C.faint }}>{hint}</span> : null}
    </div>
    {children}
  </div>
);

/** Cross-fading stack of four beats. */
export const Scene5: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const b1 = clamp01((t - 0.9) / 0.6) * (1 - clamp01((t - 6.2) / 0.5));
  const b2 = clamp01((t - 6.4) / 0.6) * (1 - clamp01((t - 11.8) / 0.5));
  const b3 = clamp01((t - 12.0) / 0.6) * (1 - clamp01((t - 18.4) / 0.5));
  const b4 = clamp01((t - 18.6) / 0.6) * (1 - clamp01((t - 24.6) / 0.5));

  const slides: { p: number; node: React.ReactNode }[] = [
    {
      p: b1,
      node: (
        <div key="cloud" style={{ position: "absolute", left: 170, top: 250, width: 1440, opacity: b1, transform: `translateY(${(1 - b1) * 22}px)` }}>
          <Window title="AI provider" hint="Firebase Hybrid AI" accent={C.sky}>
            <div style={{ padding: "26px 34px 32px" }}>
              <Field label="On-device" value="Gemini Nano · 12/12 hr" accent={C.emeraldDeep} />
              <Field label="Cloud fallback" value="gemini-3.5-flash-lite" accent={C.skyDeep} />
              <Field label="App Check" value="reCAPTCHA Enterprise" />
              <Field label="Remote Config" value="enabled" />
              <Field label="Visitor quota" value="29 / 30 day" />
              <div style={{ display: "flex", gap: 12, marginTop: 26 }}>
                <Chip bg="rgba(14,165,233,0.10)" color={C.skyDeep} style={{ fontSize: 22 }}>escalates cleanly</Chip>
                <Chip bg="rgba(26,26,26,0.05)" color={C.inkSoft} style={{ fontSize: 22 }}>per-visitor guardrails</Chip>
              </div>
            </div>
          </Window>
        </div>
      ),
    },
    {
      p: b2,
      node: (
        <div key="wasm" style={{ position: "absolute", left: 170, top: 250, width: 1440, opacity: b2, transform: `translateY(${(1 - b2) * 22}px)` }}>
          <Window title="Open a local folder" hint="experimental" accent={C.amber}>
            <div style={{ padding: "30px 34px 34px" }}>
              <div style={{ fontFamily: FONT, fontSize: 27, color: C.inkSoft, lineHeight: 1.5, maxWidth: 1250 }}>
                Parsed in this browser with <b>Tree-sitter compiled to WebAssembly</b>. No file is uploaded, and the server is never told the folder's name.
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 16, marginTop: 28 }}>
                <div
                  style={{
                    display: "inline-flex", alignItems: "center", gap: 12, height: 56, padding: "0 28px",
                    border: `1.5px solid ${C.creamLine}`, borderRadius: 10, fontFamily: FONT, fontSize: 23, fontWeight: 600, color: C.ink,
                  }}
                >
                  📁 Choose a folder
                </div>
                <Chip bg="rgba(16,185,129,0.10)" color={C.emeraldDeep} style={{ fontSize: 22 }}>
                  0 B uploaded
                </Chip>
              </div>
            </div>
          </Window>
        </div>
      ),
    },
    {
      p: b3,
      node: (
        <div key="impact" style={{ position: "absolute", left: 170, top: 236, width: 1500, opacity: b3, transform: `translateY(${(1 - b3) * 22}px)` }}>
          <Window title="What-if impact" hint="depth 3 · 3-hop blast radius" accent={C.red}>
            <div style={{ padding: "24px 34px 32px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 18, marginBottom: 22 }}>
                <span style={{ fontFamily: MONO, fontSize: 24, fontWeight: 700, color: C.ink, background: "rgba(26,26,26,0.05)", padding: "10px 20px", borderRadius: 10 }}>
                  backend/graph_builder.py
                </span>
                <div style={{ height: 44, display: "inline-flex", alignItems: "center", padding: "0 20px", borderRadius: 10, background: C.amber, color: "#2A1B02", fontFamily: FONT, fontSize: 21, fontWeight: 700 }}>
                  Analyze
                </div>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 26, marginBottom: 18 }}>
                <span style={{ fontFamily: MONO, fontSize: 26, fontWeight: 700, color: C.red, background: "rgba(220,38,38,0.10)", padding: "8px 18px", borderRadius: 8, letterSpacing: 0.6 }}>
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
      ),
    },
    {
      p: b4,
      node: (
        <div key="student" style={{ position: "absolute", left: 170, top: 250, width: 1440, opacity: b4, transform: `translateY(${(1 - b4) * 22}px)` }}>
          <Window title="Student" hint="Curriculum V2.7" accent={C.emerald}>
            <div style={{ padding: "26px 34px 32px" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
                <span style={{ fontFamily: FONT, fontSize: 26, fontWeight: 600, color: C.inkSoft }}>Topological Curriculum Progress</span>
                <Chip bg="rgba(16,185,129,0.10)" color={C.emeraldDeep} style={{ fontSize: 21 }}>48.1 edges ordered</Chip>
              </div>
              {["L1 · Foundations & Leaf Utilities", "L2 · Core Domain Models", "L3 · Application Services", "L4 · Public APIs & Entrypoints"].map((l, i) => (
                <div
                  key={l}
                  style={{
                    display: "flex", alignItems: "center", gap: 16, padding: "14px 18px", marginBottom: 10, borderRadius: 12,
                    background: i === 0 ? "rgba(16,185,129,0.08)" : "rgba(26,26,26,0.025)",
                    border: `1px solid ${i === 0 ? C.emerald + "44" : C.creamLine}`,
                    fontFamily: FONT, fontSize: 24, color: i === 0 ? C.emeraldDeep : C.inkSoft, fontWeight: i === 0 ? 600 : 400,
                  }}
                >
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
      ),
    },
  ];

  return (
    <AbsoluteFill>
      <Backdrop frame={frame} fps={fps} accent={C.sky} />

      {slides.map((s) => (
        <div key={(s.node as any).key} style={{ opacity: s.p }}>{s.node}</div>
      ))}

      {/* beat labels on the right */}
      <div style={{ position: "absolute", left: 1800, top: 300, width: 620, textAlign: "left" }}>
        {[
          { p: b1, k: "01", t: "Cloud fallback", d: "Firebase AI Logic, App Check and quotas" },
          { p: b2, k: "02", t: "Browser WASM", d: "Tree-sitter parses local folders in the tab" },
          { p: b3, k: "03", t: "3-hop impact", d: "Blast radius scored before you change a line" },
          { p: b4, k: "04", t: "Student onboarding", d: "Topological curriculum, hint on demand" },
        ].map((x) => (
          <div key={x.k} style={{ opacity: x.p, marginBottom: 26 }}>
            <div style={{ fontFamily: MONO, fontSize: 20, fontWeight: 700, color: C.sky, letterSpacing: 2 }}>{x.k}</div>
            <div style={{ fontFamily: FONT, fontSize: 42, fontWeight: 700, color: C.ink, letterSpacing: -0.8, marginTop: 8 }}>{x.t}</div>
            <div style={{ fontFamily: FONT, fontSize: 25, color: C.muted, marginTop: 8, lineHeight: 1.4 }}>{x.d}</div>
          </div>
        ))}
      </div>

      {/* beat rail */}
      <div style={{ position: "absolute", left: 170, right: 170, bottom: 330, display: "flex", gap: 14 }}>
        {[b1, b2, b3, b4].map((p, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              height: 7,
              borderRadius: 4,
              background: p > 0.5 ? C.sky : C.creamLine,
              opacity: p > 0.5 ? 1 : 0.55,
              boxShadow: p > 0.5 ? `0 0 18px ${C.sky}55` : undefined,
            }}
          />
        ))}
      </div>

      <ChapterMark
        frame={frame}
        fps={fps}
        chapter={5}
        title="Cloud Fallback · WASM · Impact"
        subtitle="App Check guardrails · in-browser parsing · 3-hop blast radius"
        accent={C.sky}
        at={0.5}
        out={24.9}
      />
    </AbsoluteFill>
  );
};
