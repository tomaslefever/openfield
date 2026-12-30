---
name: motion-design
description: >
  Direction method for motion design pieces about a product, app or game: launch videos, SaaS promos, animated interfaces, game trailers cut to the beat, and stylized 3D product commercials. Covers the brief, a six-scene storyboard with frame timings, stills before animation, the motion rules that keep it from looking like moving slides (easing, stagger, overshoot, reading time), an easing catalog tagged by character, job and the 12 principles of animation (which curve is elegant and modern, which one gives anticipation or follow-through), a separate high-energy preset, one-room-two-moods transitions, one-fix-per-message revisions and client changes. Also flat vector editorial animation (news-explainer look) made in code or with a video model. Use when the user wants a launch video, UI animation, kinetic type, trailer or 3D product spot, or says a render "looks like slides". For topic explainers, maps and data stories, and for the render engine itself, use explainer-video.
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

- **Ease everything.** Nothing moves linearly, except loops and a running background. Choose the curve by tag in EASING, not by habit.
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

## EASING

The curve is what gives a movement its character: the same card arriving in half a second can feel expensive, friendly or urgent. Pick the easing by its **tags**: first the character the piece needs, then the job of the element, then the animation principle the moment calls for.

**Tags.**

- Character: `elegant` `modern` `soft` `neutral` `snappy` `dramatic` `playful` `heavy` `light` `mechanical`
- Job: `enter` `exit` `move` (A to B inside the frame) `camera` `transition` `loop` `attention`
- Principle: `slow-in-out` `anticipation` `follow-through` `squash-stretch` `timing` `exaggeration` `secondary-action` `staging` `appeal`

Names and bezier values are the standard ones (easings.net). ● = already in the `Easing` object of the explainer engine; the others are defined in the scene with the code further down.

| Easing | cubic-bezier | Tags | Use it for |
|---|---|---|---|
| `linear` ● | none | `mechanical` `loop` | Loops, running backgrounds, spinning, scans, counters tied to real time. Never an entrance. |
| `easeOutQuad` ● | 0.5, 1, 0.89, 1 | `soft` `light` `enter` `slow-in-out` | Small things: labels, fades, cursor-size details. |
| `easeOutCubic` ● | 0.33, 1, 0.68, 1 | `neutral` `soft` `enter` `slow-in-out` `staging` | Default entrance for supporting elements and body text. |
| `easeOutQuart` ● | 0.25, 1, 0.5, 1 | `elegant` `modern` `enter` `slow-in-out` | Cards, panels, lines and charts drawing on. |
| `easeOutQuint` ● | 0.22, 1, 0.36, 1 | `elegant` `modern` `snappy` `enter` | Headlines and interface windows. |
| `easeOutExpo` ● | 0.16, 1, 0.3, 1 | `elegant` `modern` `snappy` `dramatic` `enter` `timing` `appeal` | The hero entrance: product reveal, big type. Leaves at full speed and takes a long time to settle. |
| `easeInCubic` ● | 0.32, 0, 0.67, 0 | `neutral` `exit` `slow-in-out` | Elements leaving the frame. |
| `easeInExpo` ● | 0.7, 0, 0.84, 0 | `dramatic` `snappy` `exit` `transition` | Exit right before a hard cut; first half of a whip transition. |
| `easeInOutSine` | 0.37, 0, 0.63, 1 | `soft` `light` `loop` `secondary-action` | Breathing, floating, idle sway, anything that goes back and forth. |
| `easeInOutCubic` ● | 0.65, 0, 0.35, 1 | `neutral` `soft` `move` `camera` `slow-in-out` | A to B inside the frame; gentle camera. |
| `easeInOutQuart` ● | 0.76, 0, 0.24, 1 | `elegant` `modern` `move` `camera` `transition` | Layout changes, camera travel between scenes. |
| `easeInOutQuint` ● | 0.83, 0, 0.17, 1 | `elegant` `dramatic` `heavy` `camera` `timing` | Heavy objects, slow reveals, long camera travel. |
| `easeInOutExpo` | 0.87, 0, 0.13, 1 | `dramatic` `modern` `snappy` `transition` `exaggeration` | Scene-to-scene transitions, speed ramps, match moves. |
| `easeInBack` | 0.36, 0, 0.66, -0.56 | `anticipation` `playful` `exit` | Pulls back before leaving: the wind-up of a launch or a dismissal. |
| `easeOutBack` ● | 0.34, 1.56, 0.64, 1 | `follow-through` `playful` `enter` `appeal` | Cards, buttons, badges and icons popping in. Overshoot 1.2 to 1.7 is subtle; 2 to 3 is `exaggeration`. |
| `easeInOutBack` | 0.68, -0.6, 0.32, 1.6 | `anticipation` `follow-through` `exaggeration` `playful` `move` | A move with character: wind-up, travel, overshoot. Toggles, thrown objects, a logo that behaves like a mascot. |
| `easeOutElastic` | formula only | `follow-through` `squash-stretch` `exaggeration` `playful` `attention` | Stickers, notifications, rubber and jelly. Once per scene. |
| `easeOutBounce` | formula only | `squash-stretch` `timing` `playful` `heavy` | Something that falls and lands: a ball, a pin dropping on a map. It says the object is hard and has weight. |
| `spring()` ● | physics | `follow-through` `secondary-action` `appeal` | Anything that should feel alive. Character comes from damping (stiffness 190, mass 1): 28 = no overshoot, `elegant`; 20 = about 4 %, `neutral`; 12 = about 22 %, `playful`. |

**Direction decides the family.** Entering the frame: an `Out` curve (arrives fast, settles). Leaving: an `In` curve (starts slow, leaves fast), in about two thirds of the time the entrance took. Moving while it stays on screen: `InOut`.

**By tone.** One family per piece, plus one accent curve for the hero moment. Mixing families is what makes a piece look assembled from templates.

| Tone | Enter | Move | Exit | Overshoot |
|---|---|---|---|---|
| Elegant, modern (premium, SaaS, fashion, finance) | `easeOutExpo`, `easeOutQuart` | `easeInOutQuart` | `easeInCubic` | None |
| Friendly, playful (consumer apps, food, kids) | `easeOutBack`, `spring()` damping 12 to 16 | `easeInOutBack` | `easeInBack` | On objects, never on text |
| High energy (trailers, sport, games) | `easeOutExpo` in 6 to 10 frames | `easeInOutExpo` | `easeInExpo` into a hard cut | Only on impacts |
| Calm, editorial (explainers, institutional) | `easeOutCubic` | `easeInOutCubic` | `easeInCubic` | None |
| Technical (data, HUD, industrial) | `easeOutQuart`; `linear` for counters and scans | `easeInOutQuart` | `linear` fade | None |

**The 12 principles of animation.** Some are solved by the curve, others by what the curve is applied to:

| Principle | How to get it |
|---|---|
| 1. Squash and stretch | Not a curve: scale along the direction of travel, stretched while fast and squashed on landing, keeping volume (scaleX × scaleY ≈ 1). The landing itself with `easeOutBounce` or `easeOutElastic`. |
| 2. Anticipation | `easeInBack` to leave, `easeInOutBack` to move. Or by hand: a counter-move of 5 to 10 % of the travel over 3 to 6 frames, then `easeOutExpo`. |
| 3. Staging | The hero gets the strongest curve and the longest time; supporting elements get `easeOutCubic`, shorter and smaller. |
| 4. Straight ahead and pose to pose | Pose to pose is keyframes with a curve between them (this table). Straight ahead is simulation: `spring()`, noise, particles. Poses for what must be read, simulation for what must feel alive. |
| 5. Follow through and overlapping action | `easeOutBack`, `spring()` with low damping, `easeOutElastic`. Overlap: children start a few frames after the parent and overshoot more than it does. |
| 6. Slow in and slow out | Every `Out`, `In` and `InOut` curve, chosen by direction as above. |
| 7. Arcs | Ease each axis with a different curve: x on `easeOutCubic` and y on `easeInCubic` bends a straight line into an arc. Or animate along a path. |
| 8. Secondary action | `easeInOutSine` loops of low amplitude, slower than the main action and never on the same frame. |
| 9. Timing | Duration plus steepness is weight. Heavy: longer, `Quint` or `Expo`. Light: shorter, `Quad` or `Cubic`. The same curve at half the duration reads as lighter and more urgent. |
| 10. Exaggeration | More overshoot (`easeOutBack` 2 to 3), `easeOutElastic`, `Expo` in place of `Cubic`. Belongs to the high-energy preset. |
| 11. Solid drawing | Not a curve: in depth, layers share one curve and differ in distance travelled (parallax), and the camera moves on `easeInOutCubic` or `easeInOutQuart` so volumes stay readable. |
| 12. Appeal | The consistency of the family is the personality of the piece: no overshoot reads as serious, a little as friendly, a lot as a toy. |

**Curves missing from the engine.** Paste into the scene and call with a progress already clamped to 0–1:

```js
const c1 = 1.70158, c2 = c1 * 1.525, c3 = c1 + 1, c4 = (2 * Math.PI) / 3;
const easeInOutSine = (x) => -(Math.cos(Math.PI * x) - 1) / 2;
const easeInOutExpo = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x < 0.5 ? Math.pow(2, 20 * x - 10) / 2 : (2 - Math.pow(2, -20 * x + 10)) / 2;
const easeInBack = (x) => c3 * x * x * x - c1 * x * x;
const easeInOutBack = (x) => x < 0.5
  ? (Math.pow(2 * x, 2) * ((c2 + 1) * 2 * x - c2)) / 2
  : (Math.pow(2 * x - 2, 2) * ((c2 + 1) * (x * 2 - 2) + c2) + 2) / 2;
const easeOutElastic = (x) => x <= 0 ? 0 : x >= 1 ? 1 : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * c4) + 1;
const easeOutBounce = (x) => {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
  return n * (x -= 2.625 / d) * x + 0.984375;
};
```

`Back`, `Elastic` and `Bounce` curves go below 0 or above 1 on purpose. Use them on position, scale and rotation; on opacity, color or a clipped width they must be clamped or they flicker.

In Remotion the same curves are `Easing.out(Easing.exp)`, `Easing.inOut(Easing.poly(4))`, `Easing.in(Easing.back(1.7))`, `Easing.inOut(Easing.back(1.7))`, `Easing.elastic(1)`, `Easing.bounce` or `Easing.bezier(...)` with the values of the table. In CSS and After Effects use the bezier values.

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

The flat vector section takes its "elements before scenes" rule from "100% Vox-style Motion Graphic" by @sanjii and its Spanish version "Estilo Vox MOTION" by @religiousotter1197 (Higgsfield blog, December 2026). The rest is adapted from "How to Make Motion Design With Claude Opus 5.6 (Skill + 12 Prompts)" by @sanjii (Higgsfield blog, December 2026). Rewritten and generalized for Openfield; the author's downloadable skill is not included. The style reading, scene joins and brief come from "Claude Opus 5.6: 5 Things to Know and 5 Prompts to Try", by the same author. Easing names, formulas and bezier values follow easings.net (Andrey Sitnik and Ivan Solovev); the 12 principles are those of Ollie Johnston and Frank Thomas in "The Illusion of Life". The tags and the mapping are Openfield's.
