---
name: animated-shorts
description: >
  Method for vertical animated Shorts of 25 to 50 seconds that tell a story: a drawn cartoon character in a real world, blocky toy-like characters in an "in this town..." story, or a 3D character placed inside the answer to a question. The whole film is first built as a grey-box animatic in simple 3D with the real voice, at no generation cost, then turned into finished pictures and only then into video, either as separate clips or as one 30-second multi-shot take (Muse Video 2). Covers the premise, script gates, three director's plans, the grey-box review, finished frames and the timed video prompt. Use for "animated short", "cartoon Short", "corto animado para Shorts", "blocky story", "explainer with a character", "greybox", "animatic before paying for video". For explainers drawn entirely in code use explainer-video; for dramas with actors use short-drama-screenwriter.
---

# Animated Shorts

**Find out that a shot is boring while it is still grey.** The film is built complete in simple 3D (scenes, camera, cuts, voice), corrected there for free, and only the version that works is paid for as pictures and video.

---

## FORMATS

| Format | What it is | Best for | Difficulty |
|---|---|---|---|
| **Cartoon** | Flat ink character living in a world that looks photographed | True facts that sound false, history | Lowest: start here |
| **Blocky** | Toy figures with rigid block bodies and painted faces, bright world of real materials | One strange rule and its consequences | Medium |
| **Inside the answer** | 3D person in an almost real world, made tiny or moved into the phenomenon | How or why something works | Highest: everything must look real |

Characters are original: no brands, no real people, no copy of an existing game or series.

---

## PREMISE

- **Cartoon:** propose three true facts that sound false, each with a real source, and say whether a Short about it already exists. The user picks one.
- **Blocky:** one rule in one sentence ("In this town, everything you lose falls back from the sky") and a consequence that grows (the more you miss it, the bigger it lands). Put the rule in the title.
- **Inside the answer:** a question everybody recognizes and few can explain. Find the answer in a real source and show the link. Do not explain it with arrows: put the character inside it.

**A recurring character needs one trait that produces the jokes** (hates to lose, so always loses).

---

## SCRIPT

- The strange thing comes first; the answer comes late, close to the end.
- What is heard is what is seen, on every line.
- Every frame reads on a small phone.
- 25 to 50 seconds, about 2.5 words per second.
- An ending people feel, or a last picture that joins the first one so the Short loops.

**Stop for approval** of title and script.

---

## THREE PLANS

With the script approved, and before building, offer three versions of the director's plan:

1. **Safe**: the format as described here.
2. **Bold**: the same story with a few big surprises.
3. **Crazy**: something the user has not seen in a Short.

For each: the one shot people will remember, and what could go wrong. For every line ask what everybody else would show here, and look for something else: the camera, the scale, the light, the transition, the way the character moves. The rules of SCRIPT stay.

Build the riskiest shot first, in grey. If the idea makes the story harder to follow, drop it and say why.

---

## GREY BOX

1. **Voice first.** Final or temporary voice with word timings: the cuts land on it.
2. **Block the whole film** with simple shapes: every scene, every camera move, every cut, at final length and in 9:16.
3. **Look at your own frames** (start, middle and end of each shot) and fix what is wrong before showing it.
4. **Watch it as a stranger:**
   - Without sound, is the story still clear?
   - Paused anywhere, can you tell what is happening?
   - At which second does it get boring? That is where people leave.
5. **Notes are concrete**: second, what is wrong, what is wanted. "Second 29: there are stars on the ceiling. Open the roof first, then show the sky." Not "make it better".

**Stop for approval.** On a small budget, make several grey boxes and pay for the video of the best one only.

---

## FINISHED FRAMES

One finished picture per scene before any video.

- Take from the grey box the story, timing, camera and positions. **Ignore its grey surfaces, simple shapes and light**, and do not send it as a reference for the look: the model copies what it sees.
- Name the small details of every material: scratches, threads, dust, grain, damp spots, reflections.
- Characters stay exactly as approved, from their sheet.
- Look at each picture up close. If it still looks like the grey box, or like smooth plastic, redo it before showing it.
- If a shot travels far, make two frames: how it opens and how it ends.

---

## VIDEO

**Two routes. Give the cost of both and let the user choose.**

| Route | When | How |
|---|---|---|
| **Clips** | Control, easy repairs | One scene per clip, 4 to 5 seconds, its finished frame plus the character sheets |
| **One take** | A 30-second film with a strong plan | One prompt with every shot timed, one image per shot, and the voice as audio reference |

In both, make **one short test first** (about 4 seconds, the hardest look). If it looks like the grey box, stop and find out why.

**Describe movement second by second**: what happens, what the face does, where the camera goes. Real weight and gravity; nothing appears or disappears by itself.

### The one-take prompt

In this order:

1. **Contract**: length, format, number of shots, cuts exactly at these times, each event happens once and in this order.
2. **Voice** (if any): "Audio 1 is the finished voice-over of the whole film: same words, voices and timing, clear and in front."
3. **Look**: real materials with their detail.
4. **Characters and key objects**, each bound to its image, with what must never change (exact number of parts, no beard, rigid tubes).
5. **Shots**: `start-end s, SHOT n, opens on Image n (ends as Image m)`: place, action with its second, camera.
6. **Movement** rule for the whole film (the camera never stops; heavy things land and stay).
7. **Sound**: which effects, whether there is music, voice above everything.
8. **Closing limits**: no text except…, no logos, no fades, no other people.

Write counts and places when they matter ("exactly three landers", "from 7 s to the end the film stays on the sole"): it is what prevents repeats and leaks from one scene into another. For a **continuous shot**, replace the cuts with "every new view comes from a fast camera move" and say which place never comes back.

---

## FINISH

- Compare against the grey box: every beat present, once, at its second?
- Replace only the failed stretch: another take, or a separate clip cut in at the same time.
- Captions, music and level in the edit; the voice always clearly above.
- When something new works and the user says to remember it, write it down for the next one.

---

## BRIEF TO PASTE

For the user to fill in and send to their agent:

```
Read get_skill("animated-shorts") in Openfield and follow it. New vertical Short, about [35] seconds, format [cartoon | blocky | inside the answer].
Idea: [a fact, a rule "In this town...", or a question].
Give me the title and the script with sources, and stop for my OK. Then three plans (safe, bold, crazy) and stop. Then the whole film as a grey box with the voice, and stop.
Before any generation, tell me the model, how many and the cost in USD, and wait for my yes.
```

---

## CREDITS

Adapted from "How to Make AI Shorts with Claude Opus 5.6 and Muse Video 2" by @mrmiro (Higgsfield blog, December 2026). Rewritten and generalized for Openfield; the author's three downloadable skills are not included. Not tested here on a real piece yet.
