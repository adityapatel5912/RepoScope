# RepoScope `#BuildHybridAI 2026` Launch Video — QA Report (Gate G4)

**Output File:** `D:\Aditya\Hackathon Projects\RepoScope\video\out\RepoScope_BuildHybridAI_Launch.mp4`
**Rendered:** `2026-11-30` · **Composition:** `RepoScopeLaunch`

## 1. Stream & Format Verification (`ffprobe`)
- **Video Stream:** `h264`, `1920×1080`, `30/1` fps (`yuv420p`, `crf=18`), `5,280` frames
- **Audio Stream:** `aac`, `48000 Hz`, `2` channels (stereo), `8,252` frames
- **Duration:** `176.000000 s` (`2:56`, under `180 s` ceiling)
- **File Size / Bitrate:** `34,251,807 bytes` (`34.3 MB`), `1,556,900 bps`
- **Audio Levels (`volumedetect`):** `mean_volume: -24.0 dB`, `max_volume: -1.5 dB` (no clipping; SFX-only headroom preserved for user background music)

## 2. Audio & SFX Verification
- **Music Bed:** None (clean SFX-only audio layer per user instruction so subtle background music can be layered afterwards).
- **SFX Pack (`video/public/audio/sfx/`):** Studio Pixabay SFX (`whoosh-short.mp3`, `whoosh.mp3`, `impact-bass-1.mp3`, `click-soft.mp3`, `click.mp3`, `pop.mp3`, `ping.mp3`, `chime.mp3`, and extended `3.35 s` `typing-stream.mp3` generated via FFmpeg) sequenced in `video/src/launch/audio/SfxTrack.tsx` (`0.45–0.72` gain range).
- **Timing Fixes Applied:** Removed mismatched typing SFX from Scene 04 (`nano_local.mp4` opens with existing answer and hover card, replaced with `click-soft.mp3` + `chime.mp3`) and aligned `typing-stream.mp3` (`3.35 s`) to the streaming text phase of `Cloud_Fallback.mp4` in Scene 05.

## 3. Clip Normalization & Aspect Framing (`video-pipeline/clip-manifest.json`)
All 9 source clips normalized into `video/public/clips/` at `30 fps` CFR, `yuv420p`, `-an`, `+faststart`, preserving native aspect ratios inside `<OffthreadVideo>`:
- `GithubRepo.mp4` (`1728×864`, `15.33 s`, `1.04×`) & `RepoGraph.mp4` (`1396×730`, `11.43 s`, `0.98×`) — Scene `02`
- `nano_local.mp4` (`1920×1080`, `7.00 s`, `0.46×`) — Scene `04`
- `Cloud_Fallback.mp4` (`1452×550`, `12.20 s`, `0.92×`) & `Cloud_Fallback_Hover.mp4` (`1452×550`, `8.33 s`, `0.82×`) — Scene `05`
- `MindMap.mp4` (`1396×730`, `6.20 s`, `0.87×`) — Scene `06a`
- `Impact.mp4` (`450×726`, `18.40 s`, `1.21×`), `Student.mp4` (`478×862`, `22.70 s`, `1.40×`), `Security.mp4` (`374×600`, `19.27 s`, `1.27×`) — Scene `06b–06d` in `PortraitDrawerStage`

## 4. Visual Inspection (`video/out/qa_final/`)
Extracted and visually inspected 6 frames across the rendered MP4:
- `v01_s01_meet.png` (`5.8 s`) — `Meet RepoScope.` + `7.9k tokens` + `0 B uploaded`
- `v02_s02_graph.png` (`28.5 s`) — `RepoGraph.mp4` inside `1.91:1` `BrowserChrome` + `2,833 nodes` chip
- `v03_s04_nano.png` (`57.0 s`) — `nano_local.mp4` (`1920×1080`) + `ON-DEVICE · 0 B UPLOADED`
- `v04_s05_cloud.png` (`83.5 s`) — `Cloud_Fallback_Hover.mp4` (`1452×550`) + Firebase AI Logic telemetry cards (`10,207 B sent`, `99.94% AST compressed`)
- `v05_s06_impact.png` (`104.0 s`) — `Impact.mp4` portrait drawer (`228 PTS`, `CRITICAL · 10/10`)
- `v06_s08_outro.png` (`171.0 s`) — Brand mark + wordmark + 3 CTA pills (`repo-scope-nu.vercel.app`, `github.com/adityapatel5912/RepoScope-HybridAI`, `#BuildHybridAI 2026`), zero QR codes

**Result:** PASS (zero black/frozen frames, zero text clipping, zero fabricated latency/metrics).
