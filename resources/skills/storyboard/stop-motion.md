---
name: stop-motion
title: Stop motion
description: Handmade stop-motion look. Frames read as photographs of a real miniature set with puppets built by hand, in one material chosen with the user (plasticine and clay, felted wool, cut paper, or armature puppets with fabric). Animated on twos, with fire, smoke and water made of the same material. For campaigns, short films, title sequences and pieces with animal or character casts.
---

# Style: Stop motion

Every frame should pass as a photograph of a physical tabletop set, taken with a real camera between two poses of a puppet. Never a 3D render that imitates clay, never a cartoon.

## MATERIAL

Agree on **one material** with the user before anything else and keep it for the whole piece. It decides how surfaces look, how things move and what effects are made of.

| Material | Surface | Effects are made of | Mouths |
|---|---|---|---|
| **Plasticine and clay** | Fingerprints, thumb dents, tool marks, soft sheen | Remodelled plasticine: flames, smoke curls, water as translucent strands | Replacement mouths, or the face resculpted between poses |
| **Felted wool** | Fuzzy fibres, needle marks, matte | Wool roving, cotton, cellophane | Stitched or simple shapes that swap |
| **Cut paper** | Flat layers, cut edges, paper grain, cast shadows between layers | Tissue paper, cellophane, torn paper | Swapped paper shapes |
| **Armature puppets with fabric** | Sewn seams, real cloth at miniature scale, sculpted heads | Cotton, gel, practical light | Replacement faces |

Mixing materials is a decision, not an accident: if two appear, say what each one stands for (for example dry cracked clay for what burned, fresh plasticine for what is alive) and write it under motifs.

## LOOK BLOCK

Build it from five choices and keep it identical in every prompt:

1. **Kind of image**: "a handmade stop-motion still, a photograph of a physical miniature set".
2. **Material and its marks**: the chosen material and the traces of the hand that prove it (fingerprints, needle marks, cut edges, seams). Slightly uneven, hand-made shapes.
3. **Scale and lens**: miniature scale on a tabletop, macro lens, shallow depth of field, the set falling out of focus a few centimetres behind the subject.
4. **Light**: small practical studio lights, soft shadows, a painted or lit backdrop. Light is placed, not natural.
5. **What stays out**: the materials that were not chosen, CGI smoothness, motion blur, photoreal fur or skin, text, logos.

Example for plasticine, to adapt and not to paste:

```
Handmade claymation stop-motion still. Every character and every piece of the set is sculpted by hand from plasticine and modelling clay: visible fingerprints, thumb dents and tool marks on all surfaces, slightly uneven hand-rolled shapes, glossy black bead eyes. Physical miniature set on a tabletop, photographed with a real camera and a macro lens: shallow depth of field, miniature scale, small practical studio lights with soft shadows. No felt, no wool, no fabric, no fur strands, no CGI smoothness, no motion blur, no text, no logos.
```

When the piece has two states of the same world (before and after, burnt and alive, day and night), write one short variant block per state and add the one that applies after the look block.

## LIGHT

Studio light at miniature scale: one small key with a clear direction, a soft fill, a rim to lift the puppet off the backdrop. Time of day is a gel and a backdrop, so say both ("warm amber key from the left, painted dusk sky"). Fire, embers and lamps are practical glows inside the set that tint the material around them. A color arc across the piece is the color script, as in any style.

## SHOT AND LENS LANGUAGE

- **Size in the shot list**: the base sizes. Wide shots are small: the whole set is a tabletop, so a wide shows a clearing, not a landscape. A wide always carries a scale reference (a character against a trunk).
- **Height**: at the puppet's eye level by default. The camera lives inside the set, not above it; a top-down shot is its own decision.
- **Support**: locked off on a tripod (the default), or a short motion-control move: a slow lateral slide, a slow push-in, a short vertical rise. No handheld, no drone, no whip pans, no long travelling shots: the set ends.
- **One move per shot**, with a start and an end that hold still.
- **Master framing**: a set that returns should return in the exact same framing. It is the cheapest continuity there is and a strong motif.
- **Coverage**: inserts of paws, hands and objects buy edit points and hide the hardest thing in this style, which is a consistent cast in one frame.

## MOTION

- **On twos**: 12 poses per second on a 24 fps timeline, no motion blur. Write it in the shot list header.
- Video models tend to give smooth motion. Generate normally, then conform every take to 12 poses per second in the edit so the cadence is the same across the piece. Say so in the look section.
- Poses pop into place and hold; nothing eases like CG. Small imperfections between poses (a flicker of light, a thumbprint that shifts) are welcome.
- Fire, smoke, water, steam, dust and tears are **the material, remodelled between poses**. Never real effects, never particles. Write it in every shot that has one.
- A change of state (something cracks, melts, grows, burns) is done as **replacement animation**: a short series of stills of the same framing, each one a step further. It is the native way and the plan B for any transformation a video model will not hold.
- Reversed, stepped and looped motion read as natural in this style and are cheap in the edit: generate forward and reverse it.

## DIALOGUE

Puppets speak with replacement mouths: a few mouth shapes swapped on twos, not fluid lip-sync. Keep visible lip-sync to a few shots and say which ones in the shot list; the other lines go off-screen, from behind, or over a wide. Short lines. A beak, a snout seen from the side or a mouth hidden by an object are honest ways to cover a line.

## REFERENCES

- **Character sheets**: four views on plain gray, **built in the chosen material**, with the eyes and the mouth system visible. One per recurring character, before any frame.
- **Sets**: an empty view of each set that repeats, in its master framing. A set with two states needs both views, same framing.
- **Hands and props** that interact: their own reference, at the scale of the puppets.
- The look pilot frame joins every later frame as a look reference.

## TYPICAL RISKS

The material drifting toward CGI or toward another material between shots; smooth motion and motion blur; scale that stops feeling miniature in wide shots; several characters consistent in one frame; liquids and fire turning real; a transformation of material inside one take; fluid lip-sync that breaks the puppet feel; human figures (keep them to a hand or a silhouette unless the brief asks for a puppet person). Each one needs a reference or a plan B in the shot list; for transformations the plan B is replacement animation.

## OPENFIELD

- **Prompt library** (search_prompt_library, category "storyboard", with the model you will use): the library has no stop-motion entries yet, so the look block comes from this file. Use "of:img-character-turnaround" for the sheets (adding the material), "of:img-storyboard-sheet" for a quick first board in one image, and "of:hf-camera-move-library" only for the short, slow moves this style allows.
- **Video**: put "stop-motion animation on twos, no motion blur" and the material in every video prompt, and still conform in the edit. Chain a take from the last frame of the previous one when two shots must match.
