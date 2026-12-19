---
name: explainer-video
description: >-
  Replicate the visual styles of 100+ iconic YouTube 3D & animation channels including Vox, Kurzgesagt, Fern, 3Blue1Brown, Johnny Harris, LEMMiNO, Branch Education, OverSimplified, TED-Ed, Hoog and MetaBallStudios in pure Three.js and Canvas code at $0 AI generation cost.
  Choose from 132 deterministic templates across 8 categories, including 32 developer 3D launch styles, CLI demos and Shorts.
  Use for youtube-animation, 3d-explainer videos, faceless documentaries, motion graphics, maps, SaaS product launches and open-source project reels.
  Render 1080p MP4 in 16:9 or 9:16 with neural TTS, captions, Foley, -14 LUFS mastering and automated dual-aspect readcheck QA.
---

<!-- Source: github.com/doorlessai/explainer-video (commit 94d8889), skills/explainer-video/SKILL.md and references/*.md, kept verbatim. MIT License, Copyright (c) 2026 Crazy Mei (@CrazyKaomei / github.com/kaomei). The style catalog is read from the engine itself: $EXPLAINER_ROOT/styles/INDEX.md.

MIT License

Copyright (c) 2026 Crazy Mei (@CrazyKaomei / github.com/kaomei)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
-->

# Explainer Video Studio (`explainer-video`)

Turn any topic, article, codebase, or voiceover into a broadcast-grade **1080p H.264 MP4 explainer video** drawn 100% in deterministic code (`HTML5 + HiDPI Canvas + SVG + Three.js`) with **$0 image/video generation API cost**.

## 5-Step Custom Production Workflow

### Step 1 · Resolve Engine Root, Pick Style & Aspect Ratio
1. Resolve `$EXPLAINER_ROOT` (the engine directory containing `core/runtime/stage.js`, `styles/`, and `node_modules/three`):
   - Check `../../` relative to this `SKILL.md` first (full repository clone), then check `$HOME/.cache/doorlessai/explainer-video`.
   - If neither directory contains `core/runtime/stage.js` and `node_modules/three` (for example, when installed standalone via `npx skills add doorlessai/explainer-video`), bootstrap the local 3D engine once:

```bash
mkdir -p "$HOME/.cache/doorlessai"
if [ ! -d "$HOME/.cache/doorlessai/explainer-video/.git" ]; then
  git clone --depth 1 https://github.com/doorlessai/explainer-video.git "$HOME/.cache/doorlessai/explainer-video"
fi
npm --prefix "$HOME/.cache/doorlessai/explainer-video" install
```

     Then set `EXPLAINER_ROOT="$HOME/.cache/doorlessai/explainer-video"`.
2. Read [references/style-catalog.md](references/style-catalog.md) or `$EXPLAINER_ROOT/styles/INDEX.md` (or call `open_explainer_studio` / `list_explainer_styles` in Google Antigravity to open the interactive **Explainer Studio** side pane).
3. Use the requested style or match the topic to one of **132 templates across 8 categories**. Choose from **100+ YouTube 3D & animation styles** and **32 developer launch, CLI and Shorts templates**. Read `$EXPLAINER_ROOT/styles/<style-id>/STYLE.md` and inspect `$EXPLAINER_ROOT/styles/<style-id>/demo/index.html` as your visual quality bar.
4. Confirm target aspect ratio:
   - **`16:9`** (`1920×1080`, default for YouTube explainers, product launches, lectures).
   - **`9:16`** (`1080×1920`, for YouTube Shorts, Reels, TikTok).
   - Author every scene using `st.isPortrait` and `st.safe` so both aspects work natively!

### Step 2 · Write Retention-First Narration & Shot Plan
Read [references/retention-hooks.md](references/retention-hooks.md) and [references/director-playbook.md](references/director-playbook.md):
- **0–3.5s Hook**: Start directly on a visual paradox, stark number, or counterintuitive contrast — never a generic "Welcome" slide.
- **Beat Pacing**: Change visual focal state or camera framing every **3.5–5.0 seconds**.
- **Voiceover Timing**: If generating TTS, run `core/audio/tts_align.py` *first* so exact `duration` and word-aligned `captions` cues drive your scene timestamps (`sceneWindow(t, start, end)`).

```bash
python3 "$EXPLAINER_ROOT/core/audio/tts_align.py" \
  --script-file narration.txt \
  --lang en \
  --out-wav out/voice.wav \
  --out-json out/captions.json \
  --out-srt out/captions.srt
```

### Step 3 · Author Deterministic Scene HTML
Create `<project>/index.html` importing from `/core/runtime/stage.js`, `/core/runtime/motion.js`, `/core/runtime/physical-world.js` (`createPhysicalWorld`, `PhysicalMaterials`, `drawMonumentType`, `drawPhysicalCaption`, `drawBoringCorporateSlide`, `drawPaperTearOverlay` — Three.js `ACESFilmicToneMapping` + `PCFSoftShadowMap` real cast shadows!), `/core/runtime/cinema.js`, `/core/runtime/cinema-fx.js`, `/core/runtime/primitives.js`, `/core/runtime/sketch-fx.js`, `/core/runtime/shaders.js`, and `/core/runtime/three-helpers.js`:
- **Physical World Over Dashboards**: Follow `director-playbook.md` §0 — turn abstract ideas into lit 3D/spatial physical consequences (towers piercing clouds, draining glass tanks, desert monoliths, sunlit levers) rather than dark SaaS boxes of glowing rectangles. Alternate bright daylight/gallery worlds with dramatic dark scenes, and enforce a strict Type Budget (1 monumental phrase/number per beat, zero tiny badge clutter).
- **Multi-Act Cinema Structure**: Structure every film into 4–6 distinct camera acts with `resolveScene(t, SCENES)`, bespoke medium-matched captions (`drawStyledCaptions` — never a generic template box!), and filmic cuts (`drawCutTransition`).
- **Pure Function of `t`**: Never call `Math.random()` or `Date.now()`. Use `createRng(seed)` and `noise2D(x, y, seed)` from `motion.js`.
- **Anti-Slideshow Camera**: Wrap beats in `st.useCamera({ zoom, x, y, shake, t }, () => { ... })` so the frame breathes continuously.
- **Registered Typography**: Draw all primary headlines, numbers, labels, and chips via `st.drawText(...)`, `st.drawParagraph(...)`, and `st.drawChip(...)` so they are automatically projected and checked by `readcheck`.
- **Sound Events**: Populate `events: [{ t, sfx, gain }]` using the 14 built-in procedural Foley cues (`paper_flip`, `marker`, `whoosh`, `pop`, `click`, `keystroke`, `riser`, `sub_drop`, `chime`, `radar_ping`, `data_tick`, `glitch`, `shutter`, `stamp`).

### Step 4 · Mandatory Dual-Aspect Readcheck QA Gate
Before rendering MP4, ALWAYS run automated visual QA (`[dual-aspect-qa.md](references/dual-aspect-qa.md)`):

```bash
node "$EXPLAINER_ROOT/core/render/readcheck.mjs" <project-html-or-style> --aspect both
```

- If `passed: false` (any text clipped near frame edges or overlapping another label >32%, or blank/frozen frames), fix layout coordinates in `index.html` and re-run until `"passed": true`! (Bound auto-repair loops to at most 3 passes.)

### Step 5 · Mix `-14 LUFS` Audio & Render Final 1080p MP4
Use the one-command film builder (or run `mix_master.py` + `render-video.mjs` directly, see [references/audio-tts-guide.md](references/audio-tts-guide.md)):

```bash
node "$EXPLAINER_ROOT/core/build-film.mjs" <project-html-or-style> \
  --aspect 16:9 \
  --fps 30 \
  --out out/explainer-16x9.mp4 \
  --poster out/poster.webp
```

Finally, extract 2–3 representative PNG frames with `ffmpeg` and inspect them visually to confirm visual polish before delivering the MP4 path to the user.

---

## Reference · Explainer Video Director Playbook (`DIRECTOR.md`)

> **Core Philosophy**: Ask a generic coding agent for "a video" and it builds either a boring PowerPoint slideshow or a dark-blue SaaS dashboard of glowing rounded rectangles. Ask an **Explainer Video Director** and every idea becomes **a physical place or event**: a sunlit concrete room, a paper boat on a dark sea, a glass tank draining through twelve brass valves, or a kilometer-high monolith casting desert shadows — paired with sculptural typography and `-14 LUFS` sound design.

---

### 0. The Physical-World Art Direction Manifesto (95-Point Standard)

Before writing a single line of scene code, pass these 4 tests:

1. **Physical Consequence Over Dashboard Cards**: Require a one-sentence visual brief: *"The viewer sees **[physical object]** do **[physical action]** in **[believable environment]**, revealing **[idea]**."* Never wrap an idea inside generic dark rounded UI panels, status rails, or decorative progress bars when a physical object (`core/runtime/physical-world.js`) can embody the tension directly.
2. **The Two-Second No-Text Test**: Hide all text for 2 seconds. Does the lighting, scale, and physical action still communicate the central tension? If removing the text leaves only glowing rectangles, redesign the scene around a spatial metaphor.
3. **Light Behaves Like an Author (Break the Dark-UI Monoculture)**: Do not default every video to `#090D16` dark-blue neon. Alternate purposefully across bright museum daylight (`gallery-daylight`), high-altitude sky (`stratosphere-noon`), long afternoon shadows (`desert-monument`), sunlit architecture (`sunlit-concrete`), sunset water (`sunset-ocean`), and spotlighted architectural maquettes (`noir-maquette`) with `ACESFilmicToneMapping` and real `PCFSoftShadowMap` ground shadows.
4. **Radical Typographic Restraint (Type Budget)**: Treat type either as a **monumental sculptural mass** (`drawMonumentType`) or as a **quiet, borderless guide** (`drawPhysicalCaption`). Budget **at most 1 primary phrase/number + 1 short supporting line per beat**. Delete tiny uppercase eyebrow tags (`01 / MODULE`, `SYSTEM LIVE`) and heavy black subtitle boxes unless the style specifically depicts a terminal or broadcast feed.

---

### 1. The 5 Golden Rules of High-Retention Explainer Videos

### Rule 1 · Open With a Physical Paradox or Meta-Interrupt (0.0s – 3.5s)
Never open with a title slide saying *"Welcome to our video about X."*
Open directly on **physical scale, contradiction, or a fourth-wall break** (for example, opening on a deliberately dull white corporate slide via `drawBoringCorporateSlide` whose red curve shoots through the ceiling before `drawPaperTearOverlay` rips the paper open into a 3D world!).

### Rule 2 · Motivated Camera & Earned Holds (`stage.useCamera` / 3D Rig)
Camera motion should **reveal scale or shift the viewer's relationship to the object** (craning up a 1.3 km skyscraper through clouds, plunging below an ocean waterline, or holding rock-steady on a sunlit room as a 1° beam misses its target) — never aimless floating just to keep pixels moving.

### Rule 3 · Progressive Visual Build (Never Dump Everything at `t=0`)
Stagger elements in the exact order the narrator speaks them:
1. Establish the container or coordinate grid (`0.0s–0.3s`).
2. Animate the primary curve, route arc, or structure (`0.3s–1.6s`) using `spring()` or `Easing.easeOutQuart`.
3. Trigger the highlight/stamp/beacon on the exact punchline timestamp (`1.6s–2.4s`), paired with a frame-accurate Foley cue (`marker`, `pop`, `stamp`, `sub_drop`).
4. Hold `0.8s–1.2s` so the viewer's eye absorbs the takeaway before transitioning.

### Rule 4 · Native Dual-Aspect Staging (`16:9` & `9:16`)
Never letterbox or crop a `16:9` canvas into `9:16`. Check `stage.isPortrait`:
- **`16:9` YouTube Landscape (`1920×1080`)**: Safe zone `x: 96..1824, y: 72..988`. Use asymmetric 2-column spreads, wide timelines, and panoramic maps.
- **`9:16` Shorts / Reels / TikTok (`1080×1920`)**: Safe zone `x: 72..1008, y: 140..1700` (leaves room for platform UI chrome at top and bottom). Stack headlines above tall vertical cards and switch wide multi-bar charts to horizontal bars when helpful.

### Rule 5 · Mandatory Automated Readcheck Gate (`readcheck.mjs`)
Before delivering any video to the user:
1. Every visible label drawn via `stage.drawText` / `stage.drawChip` is automatically projected through the active 2D transformation matrix and registered in `window.__EXPLAINER_READCHECK__(t)`.
2. Run `node core/render/readcheck.mjs <target> --aspect both`.
3. Fix any out-of-frame bounds or text-on-text collision (`>32%` box overlap) before rendering the final MP4.

---

### 2. Sound Design & Pacing Map

| Visual Action | Recommended Procedural SFX (`core/audio/synth_audio.py`) | Recommended Gain |
| --- | --- | :---: |
| Card / paper entrance | `paper_flip` or `whoosh` | `0.65 – 0.80` |
| Marker / highlighter sweep | `marker` | `0.75 – 0.90` |
| Metric badge / pin pop | `pop` or `chime` | `0.60 – 0.75` |
| Big stamp / tier slam / verdict | `stamp` or `sub_drop` | `0.75 – 0.85` |
| Code typing / CLI command | `keystroke` | `0.45 – 0.60` |
| Map radar / telemetry lock | `radar_ping` or `data_tick` | `0.55 – 0.70` |
| Tension buildup before reveal | `riser` | `0.65 – 0.75` |

Pair the Foley cues with one of the 6 procedural BGM beds (`editorial_pulse`, `minimal_pad`, `cyber_grid`, `docu_drone`, `bento_warm`, `finance_drive`). `mix_master.py` automatically ducks the BGM by `-9 dB` whenever narrator speech is active and normalizes the master to **`-14 LUFS`**.

---

## Reference · High-Retention Explainer Hooks & Visual Metaphors

### 1. Opening 3-Second Hook Formulas
1. **The Price Paradox**: Show the sticker price (`$29`) next to the hidden unit cost (`$92`), then slam the loss badge (`-$19`).
2. **The Divergence Gap**: Draw two lines starting together in a baseline year (`1995`) before splitting dramatically (`+410%` vs `+12%`).
3. **The Myth Redaction**: Display the conventional wisdom sentence, then sweep a redaction bar or strike-through line across the false word and stamp the real driver above it.
4. **The Scale Shock**: Place a familiar object/metric on the left (`1px` or `$1K`), then pan the camera right as the comparison bar towers across the entire canvas.
5. **The Chokepoint Zoom**: Start on the world map, then zoom 3x into a narrow strait, cable landing, or single bottleneck node where 80% of flow concentrates.

### 2. Translating Abstract Concepts Into Pure-Code Motion
Never put a wall of bullet points on screen. Convert every paragraph into one of these 8 deterministic visual structures:

| Concept Type | Visual Structure in `primitives.js` / `motion.js` |
| --- | --- |
| Cause → Effect / Pipeline | `drawFlowEdge` with animated glowing packets between `drawCard` nodes |
| Before vs. After / A vs. B | Split arena or `drawBarChart` with opposing accent colors |
| Growth / Crash Over Time | `drawLineChart` with area gradient + live tracking tip chip |
| Financial / Market Mechanics | `drawCandlestickChart` + moving average or `drawDonutChart` |
| Geographic / Supply Chain | `drawWorldMap` + `lonLatToXY` + `drawRouteArc` + `drawMapPin` |
| System / Hardware Layers | `drawIsoPrism` 2.5D stack or Three.js exploded vertical layers |
| Software / CLI Workflow | `drawWindowChrome` with typewriter code/terminal & cursor zoom |
| Probability / Compounding | Deterministic `createRng` 120-dot simulation sorting into buckets |

---

## Reference · Dual-Aspect Layout & Readcheck Acceptance Gate

Every video built with `explainer-video` must pass `core/render/readcheck.mjs` before final delivery.

### 1. Safe-Area Coordinates
`ExplainerStage` exposes `st.W`, `st.H`, `st.isPortrait`, and `st.safe`:

| Aspect | Resolution | `st.safe.left .. right` | `st.safe.top .. bottom` | Primary Layout Pattern |
| --- | :---: | :---: | :---: | --- |
| **`16:9`** | `1920 × 1080` | `96 .. 1824` (`w: 1728`) | `72 .. 988` (`h: 916`) | 2-column spread, panoramic chart/map, bottom caption & chapter rail |
| **`9:16`** | `1080 × 1920` | `72 .. 1008` (`w: 936`) | `140 .. 1700` (`h: 1560`) | Vertical stack (header → focal visual card → metric chips → caption above bottom 220px Shorts UI zone) |

### 2. What `readcheck.mjs` Verifies Automatically
1. **Zero JS Runtime Errors**: Fails immediately on uncaught exceptions or missing ES module imports.
2. **Frame Boundary Clearance**: Every non-decorative text box (`alpha >= 0.45`) projected through the active camera matrix must stay at least `14px` inside the canvas edges.
3. **Zero Text Collisions**: Pairwise intersection over minimum box area must not exceed `32%` (excluding intentional angled `stamp` overlays).
4. **Non-Blank & Non-Static Motion**: Verifies grayscale standard deviation (`minPixelStd >= 4.5`) and frame-to-frame motion difference (`maxMotionDiff >= 1.2`).

---

## Reference · Audio, Neural TTS & `-14 LUFS` Sound Design Guide

### 1. Voiceover Options
1. **Built-in Free Neural TTS (`core/audio/tts_align.py`)**:
   - Uses `edge-tts` (`en-US-ChristopherNeural`, `en-US-AriaNeural`, `zh-CN-YunxiNeural`, `zh-CN-XiaoxiaoNeural`) with word-boundary timestamp extraction to output `48kHz` stereo WAV + aligned `captions.json` + `.srt`.
   - Automatically falls back to offline local synthesis (`say` on macOS or WPM-paced silent timing cues) when offline.
2. **Bring Your Own Voiceover**:
   - Pass any recorded `.wav` or `.mp3` directly to `mix_master.py --voice <path>`.

### 2. Procedural Foley SFX (`core/audio/synth_audio.py`)
14 zero-royalty studio Foley sounds synthesized mathematically in 48kHz stereo:
`whoosh`, `pop`, `click`, `keystroke`, `marker`, `riser`, `sub_drop`, `chime`, `radar_ping`, `paper_flip`, `data_tick`, `glitch`, `shutter`, `stamp`.

### 3. Procedural Ambient BGM Beds
6 low-pass-filtered underscore beds engineered to sit cleanly underneath speech without masking vocal frequencies (`200Hz–4kHz`):
- `editorial_pulse`: Warm rhythmic pluck + chord progression (Vox / NYT / Swiss styles)
- `minimal_pad`: Deep contemplative ambient fifths (Dan Koe / Zen / Math styles)
- `cyber_grid`: Crisp synth pulse (AI pipelines / CLI / Blueprint / 3D Globe)
- `docu_drone`: Cinematic investigative tension (Dossiers / Maps / Chronicles)
- `bento_warm`: Bright modern product chords (Bento / Kurzgesagt / SaaS UI)
- `finance_drive`: Propulsive minor-seventh pulse (Bloomberg / Wealth / Leaderboard races)

### 4. Broadcast Loudness Mastering (`core/audio/mix_master.py`)
`mix_master.py` automatically ducks the BGM by `-9 dB` whenever the narrator is speaking and normalizes the final stereo WAV to YouTube's exact **`-14 LUFS` / `-1.5 dBTP`** specification.
