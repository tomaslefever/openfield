---
name: vertical-framing
description: >
  Framing method for vertical 9:16 stills and keyframes (reels, shorts, stories, vertical covers and posters). Image models rotate the scene, shorten wide objects, shrink the faces or stack two planes as a collage when a wide scene is asked for inside a tall frame. Covers writing the frame as a slice with its four edges, what fits and what does not fit in 9:16, two planes in depth without collage, the wide master followed by a reframe when proportions must be exact, safe zones, and a checklist. Use it before any 9:16 image or keyframe prompt.
---

# Vertical Framing

A vertical frame is not a horizontal scene made to fit. Most of what image models have seen is wide or square, so a 9:16 prompt that describes a whole wide scene forces the model to cheat. The cure is in the prompt: describe **a slice of the scene**, and say what each edge cuts.

---

## THE FOUR FAILURES

| What you see | What the prompt asked for |
|---|---|
| The whole scene **rotated 90°** inside the tall frame | A wide subject with every part listed: a car interior with driver, wheel, dashboard and back seat |
| A wide object **shortened or squeezed**: a stubby car, a narrow table, a monitor that is too tall | "The whole car is visible", "from bumper to bumper", any wide object asked for complete |
| Everything fits but **faces are small** and the image is flat | A list of many elements at the same distance |
| A big face **floating over** a small group, as a collage | Two planes (a close-up and a group) with no word on who is nearer |

When one of these appears, do not repeat the same prompt and do not add "vertical" or a negative phrase. Rewrite the framing.

---

## A SLICE, NOT THE SCENE

1. **One subject.** The frame belongs to one face, one figure or one object. Everything else is partial.
2. **Say it is a slice.** "This frame is a narrow vertical slice of the car interior, not the whole interior."
3. **Write the four edges.** What sits in the center, and what the left, right, top and bottom edges cut off.
4. **Name what stays outside.** "The steering wheel, the dashboard and the windshield are outside the frame."
5. **Size wide objects against the body, and cut them.** "The car is much wider than the frame: only its rear door and rear window are inside; its bonnet is cut off by the left edge and its tail by the right edge. Its roof reaches her shoulders."
6. **State gravity** inside vehicles and rooms, and with anyone lying down: "roof at the top, seats at the bottom".
7. **Lens 50 to 85mm** for people. A wide angle in a tall frame bends faces and verticals.

Do not write "phone held upright" for the camera: the model draws a phone in someone's hand. Write "vertical frame, camera in portrait orientation".

### Template

```
{Register} vertical frame, camera in portrait orientation, {lens}, {where the camera is}. This frame is a narrow vertical slice of {place}, not the whole {place}.
Center: {subject, how much of the body, where the face sits in the frame}.
Left edge: {what enters and is cut off by the frame}. Right edge: {the same}.
Top edge: {what closes the frame above}. Bottom edge: {what closes it below}.
{Wide object}: {which part is inside, which edges cut it, its height against the subject's body}.
{What stays outside the frame}. {Gravity line if needed}.
{Light, look and constraints as usual}.
```

---

## WHAT FITS IN 9:16

| Fits as it is | Needs another solution |
|---|---|
| A face; one person from the waist or knees up | A vehicle seen from the side |
| Two faces shoulder to shoulder | Two people facing each other at a distance |
| A standing figure; doors, stairs, trees, towers, corridors | A table with people around it; a group in a row |
| Depth stacked in height: foreground at the bottom, subject in the middle, background at the top | A landscape, a horizon, a long room seen across |

For the right column choose one: **slice** (one part of it, cut by the edges), **over the shoulder** (one near and partial, one far and whole), **depth** (place things behind each other, not beside each other), or **two shots** (never one frame that explains the whole situation).

---

## TWO PLANES WITHOUT COLLAGE

A close face plus a group behind is the frame that most often comes back as a collage. Say who is nearer and let the near one cover the far one:

"In the foreground, on the right half of the frame and seen from the chest up, {subject}. Behind her and to the left, a few metres further away on the same ground and out of focus, {group}. Ordinary perspective: she is simply closer to the camera than they are, and her shoulders hide part of the group. One single continuous photograph from one camera position."

---

## WHEN PROPORTIONS MUST BE EXACT: MASTER, THEN REFRAME

When a wide object has to keep its real shape (a car, a boat, furniture, a machine), when the piece also needs a horizontal version, or when several vertical shots share one place:

1. Generate the scene **wide, 16:9**, described whole. Models draw real proportions there. Check it: its errors are inherited.
2. Generate the **9:16 frame with the master as a reference**:

```
Image 1 is the wide master shot of this scene. Make a new vertical shot of the same scene, same place, same people, same clothes, same light, as if a second camera with a longer lens framed only {subject and how much of it}. Keep every object at exactly the proportions it has in Image 1: whatever does not fit is cut off by the frame edges, never squeezed, shortened, rotated or rearranged. {Gravity line if needed}.
```

It costs two images per frame. For an object whose shape matters and that exists in the world, a real photograph as a reference does the same job: say what to copy ("copy its shape, proportions and materials, not its background").

---

## WHAT DOES NOT FIX IT

- **Generating 3:4 and cropping to 9:16.** The image comes upright, but a wide object asked for whole is still shortened to fit, and the crop then cuts faces that sat near the sides.
- The word "vertical" or "9:16" alone, or a longer negative list.
- Asking again with the same prompt: rotation came back in half of the attempts.

---

## SAFE BAND

On reels, shorts and stories the interface covers part of the frame: roughly the top tenth and the bottom fifth, more with long captions. Check the platform's current template. Keep faces and the key action in the middle band, and leave the bottom for texture, not for the point of the image. Titles and captions are set locally, never by the image model.

---

## VIDEO

The keyframe follows the same rules. In a tall frame, movement along height or depth pays more than sideways movement: tilt, pedestal, push-in, pull-out, a subject walking toward or away from the lens. A lateral pan or truck shows little and brings the squeezing back as new parts enter.

---

## CHECKLIST

- [ ] Upright: sky, ceiling or roof at the top.
- [ ] One continuous photograph, no stacked or floating planes.
- [ ] Wide objects are cut by the frame, not shortened; their size against the body is believable.
- [ ] The main face takes at least a third of the width.
- [ ] No object the prompt invented by accident (a phone, a second microphone).
- [ ] Faces and action inside the safe band.

---

## TEST RECORD

2026-12-28, Seedream 5.5 at 2K, two wide scenes (a car interior with driver and passenger; a bride against a car parked by a church), two images per method. A small sample from one model: repeat it when a new model becomes the default.

| Method | Result |
|---|---|
| 9:16, scene described whole | 2 of 4 rotated 90°; the other two shrank the car or crowded the frame |
| 9:16, slice with four edges | 4 of 4 upright with the subject large and the car cut by the frame; one car slightly oversized; one drew a phone because the prompt said "phone held upright" |
| 3:4 described whole, cropped to 9:16 | 4 of 4 upright; the car shortened in both street images; one crop cut a face |
| 16:9 master, then 9:16 with the master as reference | 4 of 4 upright with the master's proportions; one scene inherited a misplaced prop from its master |
