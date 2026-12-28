---
name: cinematic
title: Cinematic
description: Live-action film look. Frames read as grabs from a feature film, with real lenses, camera emulation, motivated camera moves and light that belongs to the location. For commercials, TVC spots, brand films and short films.
---

# Style: Cinematic

Every frame should pass as a frame grab from a film shot on a real camera, in a real place. Never an advertising photo, never a render.

## LOOK BLOCK

Build it from five choices and keep it identical in every prompt:

1. **Kind of image**: "a frame grab from a feature film, not an advertising photo".
2. **Camera as character**: tonal latitude, highlight roll-off, color science. Naming a cinema camera works in image prompts; in video prompts describe the look instead.
3. **Lens as character**: spherical and clean, or anamorphic (oval bokeh, horizontal flare, mild barrel distortion), vintage diffusion, halation on highlights.
4. **Film emulation and texture**: print stock emulation, fine organic grain, natural contrast, true blacks, 180-degree shutter motion blur.
5. **What stays out**: CGI look, HDR, oversharpening, advertising retouch, text, logos other than the product's own.

Example, to adapt and not to paste:

```
A frame grab from a feature film, not an advertising photo. Large-format digital cinema camera, anamorphic lenses with oval bokeh and gentle horizontal flare, 180-degree shutter, film print emulation, soft halation on highlights, fine organic grain, natural contrast and true blacks. Real-world scale and physics. No CGI look, no HDR, no oversharpening, no text.
```

## LIGHT

The subject is lit only by the light of the place: same key direction, color temperature and contrast as the scene, the environment reflected in paint and glass, bounce from the ground, contact shadows. No studio or catalog lighting on location, no cut-out look. White balance in Kelvin, fixed within a scene. A light arc across the piece (dawn to night, cold to warm) is the strongest motif this style has.

## SHOT AND LENS LANGUAGE

- **Lens in the shot list**: millimeters or FOV in degrees, always from the same table. Wide (24–35 mm, 63–84°) for space and immersion; normal (40–50 mm, 47°) for neutral realism; portrait (75–135 mm, 18–29°) for faces and separation; tele (180 mm+, 8–12°) for compression, detail and observation.
- **Height and distance** stated: eye level, chest height, ground level, top-down.
- **Support names the feeling**: locked off (lets the moment sit), dolly (deliberate), Steadicam (floating with a character), handheld (present, half a beat late), car mount, crane, drone.
- **Every move has a motive**: it follows someone, reveals something or lands on a detail.
- **Signature moves** (drone dive, wheel cam, top-down spiral, orbit, push-in through glass, whip pan, transfer between vehicles, dolly zoom, chase cam, free fall): taken from get_skill("camera-moves"), named in the Camera column, with quieter shots around each one.
- **Coverage**: an insert of a hand or an object between two wide shots buys an edit point and hides continuity breaks.

## MOTION

Real-time by default. Slow motion is its own shot, start to finish, never mixed inside one take. Camera motion and subject motion are written separately. Speeds as numbers when they matter.

## REFERENCES

Photographic character sheets (four views on plain gray, even studio light). Real product photos. Empty wide views of each location, at a three-quarter angle with motivated light (checks in get_skill("film-production", section "LOCATIONS")). The look pilot frame joins every later frame as a look reference.

## TYPICAL RISKS

Exact reflections on paint and glass, mechanical details (doors, steps, wheels, dashboards), brand badges, traffic direction, hands on controls, crowds acting naturally, long oners beyond one clip. Each one needs a real reference or a plan B in the shot list.

## OPENFIELD

- **Prompt library** (search_prompt_library, category "storyboard", with the model you will use): "of:hf-cinema-studio-director" (genre, era, camera, lens, aperture, light, palette and pacing as fixed phrases: the source of the look block), "of:img-cinematic-contact-sheet" (nine angles of one scene with film emulation, to explore coverage before fixing a shot), "of:img-ad-storyboard-keyframes" and "of:img-storyboard-sheet" (a whole board in one image for a first pass), "of:hf-camera-move-library" (camera moves as one precise phrase), "of:img-character-turnaround" and "of:img-product-reference-sheet" (references).
- **Lens and shot-size vocabulary**: the shot sizes and the FOV anchor table of get_skill("seedance-2-5-prompt-writer", section "OPTICS"), so the shot list and the later video prompts speak the same language.
