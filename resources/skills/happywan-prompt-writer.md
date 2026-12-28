---
name: happywan-prompt-writer
description: >
  Prompt method for HappyWan and HappyWan Prime (Wan 4.0): complete scenes of up to 45 seconds with many shots, sound and dialogue in one generation. Covers modes and limits, how to give each reference a role, the block structure, how to plan 45 seconds into timed shots, what keeps a long clip coherent, the draft method (approve a 480p take and use it as a video reference for the final) with its real cost, and a review checklist. Read before writing ANY HappyWan or Wan 4.0 prompt. Trigger on "HappyWan", "Happy Wan", "Wan 4", "45 second take", "one generation short film".
---

# HappyWan Prompt Writer

HappyWan's advantage is **length with cuts**: a whole small scene, with its shots, sound and ending, in one generation. Use it when the piece benefits from that. For one isolated 5-second shot, other models are worth comparing.

---

## LIMITS

| | |
|---|---|
| Duration | 2 to 45 s |
| Resolution | 480p, 720p, 1080p |
| Sound | Native: effects, ambience, dialogue |
| References | Up to 50 images, 10 videos, 10 audios. Video references: 45 s in total |
| Modes | Text · first and/or last frame · references · edit · extend |

**A pinned first frame and references cannot go together.** With references, the opening frame is one more image, and the prompt says: "The shot opens exactly on the picture of Image 1."

---

## REFERENCES

A scene normally needs three kinds: **characters, places and key objects**. One image for each; two for a place if the film shows both of its sides.

Write one entry per reference, in load order:

- **What it is and its name**: "Image 3, the eldest: a lanky boy of about twelve, curly auburn hair, scuffed blue helmet with a headlamp".
- **What is taken**: "matches the reference completely", or "used for the layout, materials and light; the camera angles are new".
- **What is ignored**: "the sheet layout and plain background are ignored". Without it, the grey background or the sheet itself can appear in the film.

A two-state object (big and small moon, closed and open box) goes in one image with both states, and the entry says which half is which.

The number in the prompt must match the load order. Check it before generating: it is the most expensive typo.

---

## STRUCTURE

One block each, in this order. Drop the ones that add nothing.

1. **SCENE CONTEXT**: type of piece, format, seconds, number of shots, and the whole story in a few sentences, with its ending.
2. **ACTIVE REFERENCES**: the entries above.
3. **LOCATION MAP**: what is on the left, right, front and back of each place. It does not change during the film.
4. **FIRST FRAME**: camera position, who is where, what is in each hand.
5. **OPTICS** and **CAMERA**: how close and wide shots look; the operator's behavior. One camera move per shot.
6. **ACTION TIMING**: the timed shots.
7. **PHYSICS**: weights, what is taut, what floats, how water, cloth and smoke react.
8. **LIGHTING**: sources, and which one becomes the main light when the story changes it.
9. **AUDIO**: effects in order of appearance; who speaks and how, or "effects only".
10. **STYLE**: medium, materials, palette.
11. **POSITIVE CONSTRAINTS**: exact number of characters, fixed sides of the screen, and objects that stay once they appear, with the second from which they do.

---

## PLANNING 45 SECONDS

- **One idea, one ending.** Decide the last image first and make everything lead to it.
- **8 to 12 shots of 3 to 5 seconds.** Fewer if there is dialogue.
- **Rhythm by function**: hook (0-3 s) · setup · action · gag or turn · pause · payoff · last image. Name the function at the start of the line: it keeps the pace honest.
- **Each shot line**: `0:07-0:11`, camera position, who does what, where the subject sits in the frame, and what connects to the next one.
- **One pause before the ending.** Without it, everything weighs the same.
- **Count the words**: 2.5 per second, minus actions.
- **Plant the objects**: what matters at second 40 is seen before second 30.

---

## DRAFT, THEN FINAL

HappyWan has no draft button. Running the same prompt again at a higher resolution gives **a different take**. What works, according to the author of the method, is to give the approved low-resolution clip back as a video reference:

1. Full prompt at **480p**, with the final ratio and all the references. **44 seconds at most**: a 45-second clip comes out slightly longer and no longer fits as a reference (or trim it to 44.9).
2. Repeat at 480p until the take is one you would deliver.
3. Same prompt, dialogue included, same duration, ratio and references, at the final resolution, **plus the draft as a video reference**, and near the top:

> The camera movement, the staging, the timing, the lines and the performances follow Video 1 exactly, in much finer detail.

**What to expect:**

- It also copies the mistakes: bad lip sync or a wrong prop is fixed in the draft.
- It does not change the acting. For a different emotion, make a new draft without the video reference.
- Faces, fabrics and distant people are redrawn: compare them.
- It can fix the background, if the prompt says what was missing and where.
- Leave the voice references attached: the audio is generated again too.

**Do the sums before offering it.** The final also pays for the seconds of the reference video; see the notes above.

---

## REVIEW

Watch it whole, then again looking only at the background:

- Do the cuts fall at their second? Does every beat happen once?
- Buildings, furniture or props that shift after a hit or a cut?
- Characters: right number, same clothes, dirt or blood that stays where it landed?
- Left and right of each place respected?
- Does an ambitious opening camera move really happen? If it came out static, give that shot its own clip.
- Paused, fine detail can be loose; in motion it may be acceptable. Decide at normal speed.

A single bad shot does not justify another 45 seconds: replace that stretch with a separate clip, or edit it.

---

## CREDITS

Structure studied from the published prompts of "HappyWan For Animation" (@higgsfield.studio); draft method and its observations from "Happy Wan draft mode" (@mintaka); reference workflow from "Happy WAN with skills and tutorial" (@vishastudio), all on the Higgsfield blog, December 2026. Rewritten for Openfield; the downloadable skill of the last one is not included.
