# RepoScope — Zero-TTS Launch Video · EXECUTION SPEC v1.1 (approved)
**Event:** Google Firebase `#BuildHybridAI 2026` · **Project:** RepoScope (`repo-scope-nu.vercel.app`)
**Engine:** Remotion (React + TypeScript) + FFmpeg · **Output:** 1920×1080 @ 30 fps, H.264, AAC
**Runtime:** **≤ 179 s (2:59)**, target 2:52–2:58 · **Ratio:** ~70% real Chrome footage / ~30% motion graphics
**Voiceover:** NONE (zero-TTS). Instrumental + micro-SFX only.

---

## 0. PRIME DIRECTIVE — REAL VALUES FIRST
1. **Never invent a metric, latency, file count, percentage, or badge.** Every number must be read from the running app or the repository.
2. **No re-drawn fake UI presented as proof.** Motion graphics explain; the recording proves.
3. If a required value cannot be captured, **omit it** rather than approximate it. Omitting is always correct; guessing is always wrong.
4. If a clip cannot be captured after 2 honest attempts, mark it `MISSING` in `clip-manifest.json`, substitute the SVG explainer, and report it. Do not fabricate a substitute recording.

### Verified values already captured from the running app (use these, nothing else)
| Value | Source |
|---|---|
| `632 files` | Repo ingest of `adityapatel5912/RepoScope-HybridAI` |
| `2,833 nodes · 5,027 edges` | architecture graph |
| `99.97% AST compressed` | on-device telemetry badge |
| `0 B uploaded` | on-device badge |
| `ON-DEVICE (Gemini Nano)` | on-device badge |
| `100% VERIFIED` | citation hover card |
| `backend/main.py:1-15` | live citation pill (this run) |
| `CLOUD (gemini-3.5-flash-lite)` | Cloud Fallback badge |
| `10218 B sent` | Cloud Fallback badge |
| `5.69M tokens → 7.9k tokens` | AGENT CONTEXT panel |
| `99.9% less context` | AGENT CONTEXT panel |
| `59 findings` (11 critical · 37 high · 8 medium · 3 low) | 6-engine security audit |
| `CRITICAL · 10/10 · 59 impacted` | what-if impact simulator |
| `591 pytest`, `37 Playwright E2E`, `20 VS Code` | submission test suites |

**Deleted from v1 (mandatory):** the string `43.2 ms` and any latency claim. The badge's `43201ms` is **43.2 seconds**, not milliseconds; no latency figure may be shown anywhere.

---

## 1. THEME (sampled from `frontend/src/styles/tokens.css`)
- Canvas `#F3EEE3` · cards `#FFFFFF` · recessed `#F8F3E7`
- Ink `#141414` headline · `#45413A` body · `#837D6E` mono
- **Accent = coral `#F0503C`** (NOT gold). Gold `#C5A059` only for SVG pulses and metric roll-ups.
- Borders `1.5px #D9D2C0` · radius 8–24px
- **Inter** (700, `letter-spacing -0.03em`) · **JetBrains Mono** (metrics/tags)
- Browser frame: radius **24px**, soft warm ambient shadow; hard `4px 4px 0` offset shadow only on small chips.

## 2. SPLIT LAYOUT (used by Scenes 02–06)
| Element | Spec |
|---|---|
| Safe margin | 80 px sides / 60 px top-bottom |
| Left column | `x 80`, width **620** — eyebrow → headline → subline → cards |
| Right stage | `x 740`, width **1100**, radius **24 px**, 40 px chrome bar (`#F8F3E7`, 3 dots + URL pill) |
| Video ingest | `<OffthreadVideo>` only |
| Zoom | spring-eased, values `1.0 / 1.15 / 1.25 / 1.35 / 1.5 / 1.6 / 1.85` as listed per scene |
| Pan clamp | `maxOffset = ((S-1)/2) * size` so zoomed edges never show empty space |

## 3. SCENES (text → recording → zoom)
| # | Time | Left copy (≤6 words) | Right content + zoom |
|---|---|---|---|
| 01 | 0:00–0:08 | **Large codebases break AI context.** → **Meet RepoScope.** | Motion graphic: token wall `5.69M` overflowing a device + coral "secret" chips, collapsing to `7.9k` beside a `0 B uploaded` pill. Staggered `blur(8px)→0` word reveals. |
| 02 | 0:08–0:34 | `LIVE REPOSITORY` · **Any GitHub repo. Mapped in seconds.** · `632 files · 2,833 nodes · 5,027 edges` | **(a) GitHub repo page** (`github.com/adityapatel5912/RepoScope-HybridAI`) — `1.35` repo title, `1.5` file tree. **(b) app ingest → graph** — `1.15` root node `(cx .61, cy .20)` → `1.35` `backend` `(cx .66, cy .24)` → `1.6` stat card `(cx .075, cy .18)` → `1.0`. |
| 03 | 0:34–0:50 | `ARCHITECTURE` · **Why local AI actually works here.** | Gold SVG flow `Raw Repo → Tree-sitter WASM + PageRank → Firebase AI Logic Router → Gemini Nano / Cloud`. Tracks draw via `strokeDashoffset`, gold pulses travel into the router pill. |
| 04 | 0:50–1:22 | **Private. Instant. On-device.** Cards `01 Parse AST locally`, `02 Compress graph`, `03 Run Gemini Nano` (`0 cloud LLM calls`) | Real Nano clip: `1.15` chat input → `1.35` On-Device selector `(cx .86, cy .028)` → `1.6` badge `(cx .33, cy .80)` → `1.5` citation pill `(cx .25, cy .78)` → `1.6` `100% VERIFIED` hover card. **Then DevTools Network at `1.25` showing no outbound LLM request.** |
| 05 | 1:22–1:50 | `FIREBASE AI LOGIC` · **Complex query? Seamless cloud fallback.** · `App Check · Remote Config · per-visitor quota` | `1.25` selector → Cloud Fallback → `1.3` question → `1.5` answer → `1.6` `CLOUD (gemini-3.5-flash-lite) · 10218 B sent · 2799ms` → `1.35` provider panel → `1.0`. |
| 06 | 1:50–2:18 | **Built for real engineering workflows.** Rail: `5-Pillar Mind Map`, `3-Hop Blast Radius`, `Interactive Code Tours`, `Security & PR Insights` (3px coral indicator) | 4 clips: mind map `(cx .5, cy .30) 1.35` → impact `CRITICAL 10/10 · 59 impacted` `(cx .10, cy .72) 1.5` → student `(cx .09, cy .88) 1.35` → security `(cx .10, cy .45) 1.45`. Cuts snap to 120 BPM. |
| 07 | 2:18–2:46 | **Engineered for speed and precision.** | MetricBurst — ONLY these counters: **99.97% AST compressed** · **0 B uploaded locally** · **591 pytest** · **37 Playwright E2E** · **20 VS Code** · **5.69M → 7.9k tokens**. **NO latency, NO `43.2 ms`.** |
| 08 | 2:46–2:58 | **Understand any codebase. Hybrid by default.** | RepoScope mark + wordmark + **THREE pills only**: `repo-scope-nu.vercel.app` · `github.com/adityapatel5912/RepoScope-HybridAI` · `#BuildHybridAI 2026`. **NO QR codes.** Clean 3 s hold. |

## 4. AUDIO SOURCING (must exist BEFORE scene assembly)
All audio is **procedurally generated with FFmpeg** — no downloads, no external assets, so nothing can be missing.
Run this script first; it must write 5 files into `./video-pipeline/assets/audio/`.

| File | Spec | How it's made |
|---|---|---|
| `bed.wav` | 179 s, 48 kHz stereo | 120 BPM pad + pluck arpeggio + soft kick/hat, synthesized (see commands below) |
| `whoosh_soft.wav` | 0.5 s, 48 kHz mono | band-passed noise sweep, fast attack, exponential decay |
| `pop_subtle.wav` | 0.18 s, 48 kHz mono | 880→330 Hz sine blip, 3 ms attack, exp decay |
| `click_crisp.wav` | 0.07 s, 48 kHz mono | 2.5 kHz tick + high-passed noise click |
| `tick_soft.wav` | 0.05 s, 48 kHz mono | 1.8 kHz sine blip, very low level |

Reference commands (exact; run from repo root):
```bash
mkdir -p video-pipeline/assets/audio

ffmpeg -y -f lavfi -i "anoisesrc=d=0.5:c=pink:r=48000:a=0.35" \
  -af "highpass=f=400, lowpass=f=5200, afade=t=in:st=0:d=0.04, afade=t=out:st=0.42:d=0.08" \
  video-pipeline/assets/audio/whoosh_soft.wav

ffmpeg -y -f lavfi -i "sine=frequency=880:duration=0.18:sample_rate=48000" \
  -af "volume=0.4, afade=t=in:st=0:d=0.004, afade=t=out:st=0.02:d=0.16, vibrato=f=18:d=0.6" \
  video-pipeline/assets/audio/pop_subtle.wav

ffmpeg -y -f lavfi -i "sine=frequency=2500:duration=0.07:sample_rate=48000" \
  -af "volume=0.35, afade=t=out:st=0:d=0.07" \
  video-pipeline/assets/audio/click_crisp.wav

ffmpeg -y -f lavfi -i "sine=frequency=1800:duration=0.05:sample_rate=48000" \
  -af "volume=0.2, afade=t=out:st=0:d=0.05" \
  video-pipeline/assets/audio/tick_soft.wav
```
The bed is synthesized as an Am–F–C–G progression at 120 BPM (sine pads + pluck + filtered-noise hat), then loudness-normalised to −12 dB.
**Verification gate:** `ffprobe` each file; all five must exist, be non-empty, and have non-zero duration. If any is missing, stop before Remotion assembly.

## 5. APPROVAL GATES (hard stops)
| Gate | Artefact | Must be approved before |
|---|---|---|
| G1 | this spec | building scenes (DONE) |
| **G2** | **one 3×4 contact sheet per clip** with timestamps + zoom boxes marked | writing scene code |
| G3 | `npx remotion still` start / mid / end of **every** scene → `out/qa/*.png` | **full render** |
| G4 | `ffprobe` + `qa-report.md` | delivery |

**G3 is a hard stop.** No full-length render until start/mid/end stills of all 8 scenes are signed off.

### QA checklist for every reviewed frame
- Cream/coral only, no dark leaks.
- No text clipping inside `80px / 60px` safe margins.
- Zoomed targets (Nano badge, CLOUD badge, hover card) legible within 1.5 s.
- **Zero black/frozen `<OffthreadVideo>` frames.**
- Browser visible with URL bar; footage never reduced to a thin strip.

## 6. FILE TREE
```
video-pipeline/
  SPEC_v1_1.md               (this file)
  brand-tokens.json          (done)
  storyboard.json
  clip-manifest.json
  audio-cues.json
  assets/audio/{bed,whoosh_soft,pop_subtle,click_crisp,tick_soft}.wav
  assets/clips/*.mp4
  assets/qa/*.png
  capture/*.ts
  remotion/
    src/index.ts, Root.tsx
    src/components/{SmartViewport,BrowserChrome,GoldFlow}.tsx
    src/scenes/{KineticTitle,BrowserStage,ArchitectureFlow,
                StepChecklistSplit,FeatureRailSplit,
                MetricBurst,OutroCTA}.tsx
    src/audio/cues.ts
  out/qa/*.png
  out/RepoScope_BuildHybridAI_Launch.mp4
  qa-report.md
```

## 7. RENDER
```bash
npx remotion render src/index.ts RepoScopeLaunch out/RepoScope_BuildHybridAI_Launch.mp4 \
  --codec=h264 --crf=18 --pixel-format=yuv420p --concurrency=2 --gl=angle
```
Then `ffprobe` → `1920x1080`, `30fps`, `aac` stereo, **duration < 180 s**, zero stream errors.

---

## 8. DESIGN BIBLE (mandatory — no improvising on taste)

### 8.1 Typography scale (use exactly these)
| Role | Font / weight / size | Colour |
|---|---|---|
| Eyebrow | JetBrains Mono 600, `16px`, `letter-spacing 4px`, UPPERCASE | `#F0503C` |
| H1 headline | Inter 700, `64px`, `line-height 1.06`, `letter-spacing -0.03em` | `#141414` |
| Subline | Inter 400, `28px`, `line-height 1.4` | `#6B655B` |
| Card title | Inter 600, `26px` | `#141414` |
| Card tag | JetBrains Mono 400, `20px` | `#837D6E` |
| Step number | JetBrains Mono 700, `26px` | `#F0503C` |
| Metric counter | JetBrains Mono 700, `128px`, tabular-nums | `#C5A059` |
| Metric label | Inter 500, `26px` | `#6B655B` |
| URL / mono chip | JetBrains Mono 500, `22px` | `#45413A` |

Rules: headline **max 2 lines / max 6 words**; subline **max 10 words**; card tags **max 4 words**. Never bold body copy. Never more than 2 type sizes in one card.

### 8.2 Spacing grid (8 px base)
- Safe area: `80px` horizontal, `60px` vertical — nothing meaningful outside it.
- Column gap: `40px` minimum between text column and browser frame.
- Card padding: `28px`. Card-to-card gap: `20px`. Section vertical rhythm: `32px`.
- Left text column `620px`; right browser `1100px`. Text must never wrap into the browser frame.

### 8.3 Colour discipline
- Background is ALWAYS `#F3EEE3`. Never white-out, never go dark.
- Coral `#F0503C` is the ONLY accent (active borders, step numbers, indicator bars, key stat highlights).
- Gold `#C5A059` only for SVG pulses and metric roll-ups; never on cream text below 96 px.
- No new hues, no purple/cyan/neon. Only two faint radial warm glows at ≤ 8% opacity.
- Hairline borders `#D9D2C0`. No pure-black outlines on large frames.

### 8.4 Elevation & shape
- Browser frame: radius `24px`, border `1.5px #D9D2C0`, shadow `0 24px 64px -16px rgba(22,21,19,0.10), 0 4px 16px -4px rgba(158,123,52,0.08)`.
- Small chips: radius `10px`, border `1.5px #D9D2C0`, optional `2px 2px 0 #141414`.
- No glassmorphism, no blur stacks, no heavy drop shadows on text.

### 8.5 Motion physics (no `linear` on UI)
| Motion | Remotion `spring()` | Bezier |
|---|---|---|
| Snappy entry | `{ damping: 18, stiffness: 220, mass: 0.8 }` | `cubic-bezier(0.16,1,0.3,1)` |
| Word reveal | `{ damping: 22, stiffness: 260, mass: 0.6 }` | `cubic-bezier(0.22,1,0.36,1)` |
| Camera zoom/pan | `{ damping: 26, stiffness: 120, mass: 1.2 }` | `cubic-bezier(0.65,0,0.35,1)` |
| Scene exit | `{ damping: 20, stiffness: 280, mass: 0.7 }` | `cubic-bezier(0.7,0,0.84,0)` |

- Word stagger: 2–3 frames apart, `blur(8px)→0` + `translateY(14px)→0`.
- Zooms settle without overshoot. Ambient drift is the ONLY allowed linear motion (`scale 1.00 → 1.025` over 120 frames).
- Every cut and reveal snaps to a multiple of 15 frames (120 BPM).

### 8.6 Readability rules
- Minimum on-screen body size after any zoom: **20 px**. If a zoom would make text smaller, zoom deeper or move the callout.
- Callouts sit on cream or on a white card — NEVER directly over the graph canvas or chat output.
- A frame must read in **≤ 1.5 s**. Hold time = `1.1 + (WordCount / 3.2)` seconds minimum.

### 8.7 Anti-patterns (instant QA reject)
- Dark-mode, neon, purple/cyan, stock SaaS gradients, glassmorphism.
- Center-stacked floating callouts over the recording.
- Text over the architecture graph or chat output.
- Tiny recordings or recordings cropped to thin strips.
- Empty margins caused by zooming past the content box.
- Fabricated numbers, fabricated latency, fabricated badges.

## 9. EXECUTION RULES FOR A MID-REASONING AGENT
1. Follow this document literally. Do not redesign, re-theme, or "improve" the palette.
2. Use exact file paths, exact commands, exact frame numbers from this spec.
3. **Never guess a metric.** If it isn't in §0's verified table, don't print it.
4. Before each gate, produce the artefact and STOP for approval. Do not continue past a gate without it.
5. If a command fails, paste the exact error and stop. Do not silently retry-and-hope.
6. If an asset is missing, generate it (audio via §4, clips via capture) rather than stubbing it.
7. After every change, re-run `ffprobe` on affected media and record it in `qa-report.md`.

