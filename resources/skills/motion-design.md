---
name: motion-design
description: >
  Direction method for motion design pieces about a product, app or game: launch videos, SaaS promos, animated interfaces, game trailers cut to the beat, and stylized 3D product commercials. Covers the brief, a six-scene storyboard with frame timings, stills before animation, the motion rules that keep it from looking like moving slides (easing, stagger, overshoot, reading time), a separate high-energy preset, one-room-two-moods transitions, one-fix-per-message revisions and client changes. Also flat vector editorial animation (news-explainer look) made in code or with a video model. Use when the user wants a launch video, UI animation, kinetic type, trailer or 3D product spot, or says a render "looks like slides". For topic explainers, maps and data stories, and for the render engine itself, use explainer-video.
---

# Motion Design

A launch video is one idea shown in motion. Code animates what must be exact (interface, type, numbers); generated video supplies only what code cannot do (places, characters, camera through a real space).

---

## BRIEF

Ask for it all at once, and say what will be used in place of anything missing:

- What it is, for whom, and what the viewer should do at the end.
- Brand book, logo, fonts, colors.
- **Interface as separate parts** (SVG, or layers exported from the design file). A flat screenshot can only be moved around, not animated.
- Music track, or its character. Format, length, frame rate.

Then write the **key message in one sentence**: the one thing the viewer should remember. Every scene serves it.

**Style references.** With two to four images of the look the user likes, first say in five short lines what they share: **palette · type · shapes · texture · rhythm**. That reading is the style of every frame. Take the style only, never the logos, characters or layouts in them.

---

## STORYBOARD

Six functions for about 30 seconds. Durations are a starting point and follow the music:

| Scene | Job |
|---|---|
| 1. Hook | The viewer's problem in a few moving words |
| 2. Tension | The problem gets worse or gets concrete |
| 3. Turn | The product appears and changes the situation |
| 4. Proof | The interface doing the main thing, step by step |
| 5. Payoff | The result: calm, order, a number |
| 6. Invitation | Logo, one line, one action |

For each scene: composition · on-screen text · camera · **order in which things enter** · transition · exact frames in and out.

**Stop for approval.** Then make **one still per scene** with final layout, type and color, and get those approved too. No animation before the stills: a layout error is cheap in a still.

---

## MOTION RULES

A video looks like moving slides when everything travels at one constant speed and arrives together. So:

- **Ease everything.** Nothing moves linearly, except loops and a running background.
- **Stagger.** Related elements enter one after another, a few frames apart (4 frames at 60 fps is a good start; about 2 at 30 fps), never as a block.
- **Subtle overshoot** on cards and buttons, none on body text or logos.
- **Reading time.** Text holds still long enough to be read twice. Camera slow while there is something to read, faster between scenes.
- **One focus.** One element moves the eye at a time; the rest supports it.
- **Cause and effect.** A number changes because something happened: each task checked moves the counter by one. Counters count, they do not jump.
- **One main movement per scene.** If two compete, one belongs in another scene.
- **Continuity.** An element of one scene becomes part of the next (a card grows into the window, a button into the background). Scenes are joined by a shared shape, color or direction: write which one in the storyboard, next to what moves.
- **Inside the frame.** Nothing overlaps a headline or leaves the safe area unless it is a decision.
- **Sound follows motion**: a simple score made in code can place its accents on the main movements; an effect on camera moves, text entrances and transitions, at the exact frame.

---

## HIGH-ENERGY PRESET (trailers, games, sport)

The opposite energy needs its own rules, kept **apart** from the restrained ones so that one project does not contaminate the other:

- Hard cuts on the beat; analyze the track first and mark beats, drops and silences.
- Aggressive type, few words, speed ramps, controlled shake, impact flashes, sound designed around the drops. Avoid repeated full-screen flashes (no more than three per second, for photosensitive viewers).
- Contrast: a silence or a still before the biggest hit.
- Real gameplay stays truthful: mechanics and interface are not altered, and generated shots are cinematic inserts, not fake gameplay.
- Generated shots start from the character sheet and real captures, two or three clearly different ones.

---

## 3D AND SPACES

**Dimensional interface.** Split the parts across depth layers with slight thickness, rounded edges, contact shadows, one light logic and shallow focus, and move the camera through them. Text that must be read stays facing the camera.

**One room, two moods.** The product is what changes the place:

1. Generate the **before**: the space with its mess and its light (night, warm practicals).
2. **Edit that same image** into the **after**: main objects in place, clutter gone, morning light.
3. Check that geometry and camera match in both.
4. Generate the transition with the two images as **first and last frame**: what moves (papers, colored pieces), where it goes, how the light changes, and that the room and camera hold.

**Real 3D** (glass, particles, physical materials): Blender or Three.js. Prompts alone give images, not a scene that can be revised.

---

## FLAT VECTOR EDITORIAL

The look of news explainers: clean shapes, a fixed palette, cut-out objects, camera moves that seem drawn. Two ways to make it:

| | In code | With a video model |
|---|---|---|
| Good for | Exact text, figures, maps, charts, easy corrections | Characters, places and organic movement that would take long to draw |
| Cost | USD 0 in generation | Price per second |
| Weak at | Rich drawn scenes | Letters and numbers |

They mix well: generated scenes without text, and labels and data on top in code.

**Elements before scenes.** Whatever appears in more than one shot (background, building, character, object) is made **once as a still**, approved, given a name and passed as reference in every scene. Skipping it means each scene invents its own version.

1. Fix the style in one sentence: palette with exact colors, line or no line, texture, type of shadow. The same sentence in all prompts.
2. List of elements, then the stills.
3. One scene per clip: what enters, from where and in what order; one camera move, flat and lateral or a push between layers.
4. Corrections on an existing shot, one sentence per change (background color, a different building), with a model that edits video. Compare its price with repeating the clip.

**Brief for a flat vector explainer:**

```
Make an animated explainer in flat vector editorial style about [topic]: three scenes, 9:16.
First show me the style sentence, the palette and the list of elements that repeat, and say for each scene whether it is better in code or generated, with the total cost.
Make the elements as stills and wait for my approval. Then one test scene, and the rest when I approve it.
Texts and figures are added on top, never generated inside the video. Check every figure against its source.
```

Do not name a channel or outlet, or copy its logo, in prompts or deliveries: describe the traits.

---

## REVIEW

Look at your own preview before showing it, at several frames per scene:

- Overlapping or cut-off text? Interface outside the frame? A jump between scenes?
- Cards that appear all at once? Constant speed?
- Camera too fast to read? Counters that jump?
- Brand colors, fonts and spelling right? Sound on its frame?

**One problem per pass**: layout first, then entrances, then camera, then details, then sound.

**Client changes.** List each requested change literally, change only that, keep timing and layout, and render again. If a change forces another one (a longer line that no longer fits), say so before doing it. Deliver with the list of what can still be adjusted: copy, numbers, colors.

---

## BRIEF TO PASTE

For the user to fill in and send to their agent:

```
Read get_skill("motion-design") in Openfield and follow it. Make a [20]-second motion design video for [product or brand], 1920x1080, 30 fps. The one thing viewers should remember: [message].
I attached style references: tell me first in five short lines what they share, and take the style only.
Show me six storyboard frames with one line each on what moves and how it leads to the next. If you generate them, tell me the model and the cost in USD first. Wait for my OK, then build it in code, with sound, check stills of every scene and give me the MP4 and the project files.
```

---

## CREDITS

The flat vector section takes its "elements before scenes" rule from "100% Vox-style Motion Graphic" by @sanjii and its Spanish version "Estilo Vox MOTION" by @religiousotter1197 (Higgsfield blog, December 2026). The rest is adapted from "How to Make Motion Design With Claude Opus 5.6 (Skill + 12 Prompts)" by @sanjii (Higgsfield blog, December 2026). Rewritten and generalized for Openfield; the author's downloadable skill is not included. The style reading, scene joins and brief come from "Claude Opus 5.6: 5 Things to Know and 5 Prompts to Try", by the same author.
