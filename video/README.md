# RepoScope — #BuildHybridAI 2026 demo video

Deterministic 2560×1440 @ 60 fps composition built with Remotion.
Timing lives in one place (`src/timeline.ts`) so the voiceover and the
visual beats cannot drift apart.

## Output

`../RepoScope_BuildHybridAI_Demo.mp4` — H.264, yuv420p, 2560×1440, 60 fps, ~2:40.

## Commands

```bash
npm run studio    # live preview / scrubbing
npm run render    # render the master MP4
npm run still -- --frame=1800 --output=frame.png
```

## Structure

```
src/
  timeline.ts        scene boundaries, VO offsets, total duration
  theme.ts           design tokens (cream/ink/emerald/sky/amber), easing
  Root.tsx           sequences + audio
  Composition.tsx    <Composition> registration
  components/        backdrop, typography, chips, chapter lower-third, shot frames, brand
  scenes/            Intro, Scene1..Scene6
public/
  master_audio.m4a   six loudness-normalised VO tracks placed on the timeline
  shots/             real 2560×1440 captures from the live app
```

## Capture notes

The live UI was captured from real Chrome via CDP at DPR 1.6 so the app
renders at true 2560×1440, then cropped to the content box (no letterboxing,
no upscaling). Detail beats the app could not fit on screen — the six-pillar
mind map and the impact result — are re-drawn as vector panels using the real
values read from the running app.

## Verified figures shown on screen

| Value | Source |
| --- | --- |
| 631 files · 2,832 nodes · 5,026 edges | live graph for `adityapatel5912/RepoScope-HybridAI` |
| `backend/graph_builder.py:1-15` | live Gemini Nano answer, AST-verified |
| 0 B uploaded · 95922 ms · 99.97% AST compressed | on-device telemetry badge |
| 59 findings (11 critical · 37 high · 8 medium · 3 low) | 6-engine security audit |
| CRITICAL 10/10 · 59 impacted · 3 hops · 228 pts | what-if impact simulator |
| 591 / 37 / 20 / 99.94% | pytest, Playwright, VS Code tests, compression (submission) |
