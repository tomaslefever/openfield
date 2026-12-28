---
name: film-production
description: >
  Production method for cinematic AI scenes and short films: the order of work that avoids wasted takes, locked assets (locations, characters, props), casting, location checks, the clay-and-swatches technique, video IDs for characters and props, grey-box previs and camera maps when words are not enough, a three-level diagnosis for takes that look generated, and finishing. Use when building a scene or film with recurring characters or places, when preparing references before video, when a location or face drifts between shots, when a huge world looks like a miniature, when a camera path or choreography keeps failing from text, when a take "looks AI" and nobody can say why, when making a fashion film or putting one person in several looks and places, or when planning drafts, edit and finish. Trigger on "locations", "casting", "assets for the film", "previs", "it looks AI", "slop", "why does this take fail", "fix this take".
---

# Film Production

How to get from a script to a finished scene without paying for the same shot many times. The other skills say how to write a script, a shot list or a prompt; this one covers what sits between them: the assets, the control of difficult shots, the diagnosis of bad takes and the finish.

**The principle: settle it as an image before it costs a video clip.** A video model does not repair a weak reference, it repeats the weakness in every frame.

---

## ORDER OF WORK

1. **Script**: beats, action, dialogue.
2. **Assets**: characters, locations, props. Approved and tagged.
3. **Shot list**: size, angle, action, line, seconds.
4. **Prompt**: one structured brief per clip.
5. **Takes**: drafts first.
6. **Edit**: cut, sound effects, music, color, upscale.

**Gate:** if an asset on screen is not approved, the shot is not generated. Two takes of the same text-only prompt give two different casts and two different rooms, and they will not cut together.

**First scene with a new user or a new world:** 30 seconds, three shots (a wide, a medium, a close-up), one character, one location. It tests identity, room and light together at the lowest cost.

---

## SCRIPT TO CLIPS

**Flag what cannot be filmed.** Before formatting anything, list every line that only exists in a character's head ("she thinks about her husband") and suggest one visible or audible version for each (a faded photo by the register). The writer decides: do not add scenes, characters or dialogue.

**Word budget.** Natural speech runs at about 2.5 words per second. Seconds of a beat = words ÷ 2.5, plus its actions and pauses. In a 20-second clip that leaves 30 to 40 words. Over budget, split the clip; never cram.

**Clip table**, cut at natural breaks (a new line, a reaction, a camera change):

| Clip | Seconds | What happens | Exact dialogue | On screen | Props in use | Must match the previous clip |
|---|---|---|---|---|---|---|

The last column says where people stand, what each hand holds and the state of the light. Everything that appears in more than one row is the **shopping list** of assets to make.

---

## ASSETS

- **What gets its own image:** every recurring character and location, and any object seen in more than two shots (a bottle, an earpiece, a weapon, a jukebox).
- **Name like a script supervisor.** Each asset has a type, a name, a state or direction and a version: `leo, character-sheet, base, v7` · `leo, character-sheet, flamethrower, v2` · `bar, location, back, v1`. The approved version is the only one used in prompts.
- **One sheet per state.** A new outfit, a wound, wet hair or a different prop in hand is a new sheet, always made from the original face, never from the previous state's sheet.
- **Maximum resolution** for sheets and locations: the video model can only use the detail it receives.

### Image models by job

| Job | What to look for |
|---|---|
| First looks, faces, materials | A model with a photographic look: natural lens, directional light, organic grain |
| Layout, sheets, local edits | A model that follows instructions and keeps what was not mentioned |

Models that are strong at layout tend to leave surfaces plastic or oversharpened. Learn to see each model's fingerprint: pushed contrast and lashes sharper than a lens would draw, a warm cast on skin, flat light with no direction, pores that repeat like a pattern, a face that slides toward a generic one.

**Photograph, not render.** An image prompt for an asset states a capture spec (camera, lens, aperture, ISO), one motivated light with falloff, and imperfections where they would really build up (pores, creases, wear, grime). If a sheet comes back plastic, add imperfection and redo the sheet: this is the cheap stage. Brand or franchise names can get an image blocked; describe the thing in plain words.

### One pass, always from the original

Every full-image edit re-renders the whole picture and loses skin and texture. After five passes it shows; after ten it is ruined, and asking to undo does not bring detail back.

1. Collect every correction first, then apply them in **one** edit of the untouched original.
2. For a small fix, use a **mask**, or composite only the corrected area over the original.
3. Not right? Go back to the original and rewrite the edit. Do not edit the edit.

---

## LOCATIONS

The location is the reference with the most weight in how a clip looks. The source workshop puts it at roughly 70 % of final quality: a rule of thumb, not a measurement. A location full of neon, light beams and gloss gives a clip that looks generated, however good the character is.

**Three checks before approving one:**

1. **Motivated light.** You can point at the source: a window, blinds, a lamp, a monitor. No bright corner without a reason. Write one precise source ("one hard shaft of late-afternoon sun through the blinds") and shadows that still hold texture.
2. **An anchor.** One large landmark: a couch, a bar counter, a truck, a stage. Blocking is written against it ("he stands to the right of the couch"). Without it characters drift in empty space.
3. **Three-quarter angle.** Corners, floor and depth are visible. From a flat frontal view, the model invents the side walls as soon as the camera pans.

**Then:**

- **Reverse view.** Make the 180° opposite angle of the same room, for shot / reverse shot. Same light source, seen from the other side.
- **Test clip, empty.** A short draft from more than one angle: furniture stays put, color temperature and shadows match.
- **Test clip, with the character.** One close-up and one wider walking shot. Do not judge the acting, only whether face, room and light hold together.
- **One line for the prompts**: the angle, the light source, the anchor. Reuse it word for word.

### Clay and swatches

For an invented set that must have an exact layout **and** believable surfaces:

1. **Clay layout** with the layout model: geometry and framing in plain grey, no color, no texture.
2. **Swatches** with the photographic model: one image per real material (sand, rusted metal, chipped paint, cable, stone) in the light of the scene.
3. **Recombine** with the layout model: the clay image plus every swatch as references. Say which image defines what: "Image 1 defines geometry and framing only; the wall surface comes only from Image 2".

---

## SCALE

A huge place looks like a model when nothing tells the viewer how big it is. More buildings or the words "epic" and "colossal" do not fix it. Five cues do:

1. **Human anchor.** Something of known size close to the camera: a person, a door, stairs, a boat. Same proportions in every shot.
2. **Scale ladder.** At least three levels: human (doors, steps, tools) · large structures one can walk up to · monumental ones on the skyline. State the relation, not the adjective: "she is shorter than a single block of the foundation". Doors, stairs and balconies are the right size for whoever lives there.
3. **Three depth layers.** Textured foreground, the character's route in the middle, silhouettes behind, separated by natural haze. Uniform blur does the opposite: it gives a miniature.
4. **Camera inside the place.** Eye level or low, from a street, a pier or an interior, moving with the character and slowly, so near things pass faster than distant ones (parallax). A fast flight over everything shrinks it.
5. **A fixed map.** Write the route and the landmarks ("temple ahead, canal on the right, stairs behind") and keep them when the angle changes.

**Check, in the opening frame and again in motion:** does the character fit through the door? Are the steps climbable? Does the near layer move faster than the far one? Is the same landmark found after the cut? If the still works and the clip does not, fix the camera before adding detail.

---

## CHARACTERS

**Casting is choosing, not describing.** Images are cheap next to video: audition a batch of faces and pick. Close-ups only, on neutral grey. Write only what the script demands and let the rest vary; a long description gives the same face every time. Agree on how many and the cost with the user first.

**Face and wardrobe are cast apart.** Lock the face as a natural portrait, explore outfits on a grey background, then combine both in the sheet.

**What makes a face believable:** asymmetry, real pores, small blemishes, a catchlight in the eyes, a readable iris color. Light with some shape, never a flat beauty light, no colored rim light, no render look. Start from a clean baseline: nothing torn or dirty until the story asks for it.

**The sheet.** Few panels: each extra view takes pixels from the others and gives the model one more face to follow. A sheet of fifteen views is a portfolio, not a reference. The layout to use is in the notes above.

**When the face drifts in wide shots**, the usual cause is the small, soft head of the full-body view, which the model copies. The remedy is a three-panel variant of the sheet: one large three-quarter portrait (about a quarter to a third of the sheet) plus front and back full-body views **cut at the neck**, so there is only one face to follow.

### Video ID

When voice and behavior matter as much as looks, a still is not enough. Make a clip of about 10 seconds of the character on plain grey: a close-up, then full body, moving a little and saying one or two lines in the final voice. Once approved, it goes as a **video reference** next to the sheet, and the voice stops changing between clips.

---

## WARDROBE AND LOOKS

For fashion films, lookbooks or one person in several worlds. **Three references, each with one job**, so none of them contaminates another:

| Reference | Gives | How it is made |
|---|---|---|
| **Person** | Face, hair, skin | Frontal photo in soft even light, whole face and hair visible, no glasses or cap. The user, or someone who agreed |
| **Place** | Only the place | Empty plate, nobody in it, open clear floor in the lower half where the person will stand |
| **Outfit** | Only the clothes | Fitting sheet: front, three-quarter and back on neutral grey, same height, **heads covered with plain grey** |

- **The outfit sheet has no face on purpose.** Say it in the prompt: "the board shows the outfit without a face; the face is the face of Image 1". Cover the heads in an editor after generating the sheet.
- **From garment photos**, say what each one defines ("Image 1 defines the coat; Image 2 only how the leather looks") and take nothing else from them: no people, poses, background or light.
- **From the user's own room**: edit their photo keeping camera, lens, tilt, horizon and floor perspective, and rebuild ground, left, back and right one by one. The person filmed in that room then fits the new place.
- **One look first**, then the series: same camera height, lens and structure in all of them; what changes is place, outfit, light and gesture.
- **The clip**: about 4 seconds, one handheld take, one or two gestures with their second, and the clothes react a moment after the body. State where the person stands, how much of the body is in frame at the start and at the end, and what is on each side.
- **Brands**: use clothes the user owns or is allowed to show. Do not generate another house's logos or monograms, or present the piece as its campaign.

---

## SHOT LIST GATE

A shot is ready when four things are filled in: **size and angle · what happens · the line, or "no line" · seconds.** If one is missing, the shot is not ready to generate.

- Size, angle and lens open the description of every shot.
- One sentence before the list: who wants what, and what stands in the way. Then the emotional turns. Then the shots.
- Fit scenes to the clip limit of the chosen model. A longer scene is split at a point where the edit would cut anyway.
- The prompt of a clip gives: references, start state at 0:00, timed action, timed dialogue with its delivery, camera, light and **end state**.
- **Bind, do not describe.** With a sheet attached, write "the woman from Image 1" and stop. Describing her clothes again competes with the reference.
- **Same words in every clip** for the grade sentence, each voice and the location line. Paste them, do not rewrite them.
- **Lock what must not move**: "the car at the pumps is parked and static, its doors stay closed".
- **Hands**: say what each one holds. **Several people**: one distinguishing identifier each.
- **Practice without rendering.** Make three stills of a simple action (someone enters, leaves a parcel, someone reacts). Do coat, parcel and shadows match? Is the parcel visible when it lands? If one frame fails, rewrite only that shot.

---

## PRE-FLIGHT

Read all the prompts of the scene in order, as a continuity supervisor, before the first generation. It is free, and most bad clips were already wrong on paper.

1. Does the clip start where the previous one ended (positions, props, light)?
2. Is the camera on the same side of the action?
3. Is each prop in the hand it was in?
4. Are the grade sentence and the voices word for word the same?
5. Could a person be duplicated?
6. Is everything that must stay still locked?
7. Does the dialogue fit at 2.5 words per second?
8. Is any character described instead of bound to their image?

Deliver it as `Clip | Problem | Why it will fail | Exact fix`, with PASS for the clean ones, and correct only the blocks that need it. List what had to be assumed: continuity errors hide there.

**Production sheet.** Keep one document for the scene with a card per clip: number, one-line summary, references **in load order**, full prompt, status and approved take.

---

## ADVANCED CONTROL

Use these when the text prompt has failed two or three times for the same reason. More attempts with the same words will not fix it.

| Problem | Tool |
|---|---|
| Exact choreography or camera path | Grey-box previs |
| Several shots in one large place | Top-down map |
| An object that changes shape or works differently each time | Prop ID |
| Cuts inside one clip that lose the place | Context shot |
| Stiff or exaggerated acting | Emotional context |

**Grey-box previs.** Block the scene with grey primitives in Blender or Three.js, animate bodies and camera, render it and pass it as a **video reference** for motion and camera, next to the assets that define the look. If the direction or path is wrong, fix the previs, not the prompt: moving a box is free. The model copies **everything** it sees, so remove guide lines, labels, grids and colors: a guide line comes back as a broken texture. Say it in the prompt: "Video 1 defines camera path, blocking and timing only; surfaces and light come from the images".

**Handheld feel.** The small shake of a real operator is hard to describe. Record a camera move by hand (a phone clip of a similar move, or a tracked phone driving the 3D camera) and use it as the camera reference.

**Top-down map.** Draw the place from above as a clock face: where 12 is, the landmarks, who stands where, where the camera starts and its path. Use it to write every shot of the scene with the same directions ("camera starts at 5, travels counter-clockwise past 3 to 12"). It is for you and for the text; keep the drawing out of the references.

**Prop ID.** A short clip that shows how the object works (it opens, lights up, the record goes in), made once and approved. Attach it as a video reference in every shot where the object is used.

**Context shot.** Open a multi-shot clip with about two seconds of the wide view: the place, who is where, the light. The following cuts inherit it. Trim it in the edit if it is not needed.

**Emotional context.** Give the situation, not a list of facial muscles. "Left lip twitches, brows furrow" gives a caricature; "he has just lost his job and is hiding the panic from his daughter" gives small natural expressions. Add at most one visible action that the edit needs ("he puts the phone face down"). Tell the listener what to do too, or they freeze.

**Storyboards.** A drawn board or sketch is for whoever writes the prompts, not for the video model, which will copy the drawing.

---

## TAKE DIAGNOSIS

What gives a generated take away has three levels. **Fix from the bottom up**: there is no point directing the performance of a hand that melts.

| Level | The question | Typical signs |
|---|---|---|
| **1. Integrity** | Is everything whole? | Bodies, hands or props that morph; weightless motion; objects that change size; contact that misses or passes through |
| **2. Logic** | Does cause lead to effect? | A hit with no reaction; a wound or stain gone in the next shot; light with no source; someone who exits left and comes back from the wrong side |
| **3. Cinema** | Do you believe it? | Nothing glitches, yet: people parked in the center of the frame, stock composition, emotion spelled out, a generic look |

**What to look at, by area:**

- **Image:** flat light from nowhere · waxy skin, no catchlight · oversharpening and halos · mush in fine detail and crowds · everything in focus · plastic, game-render look · neon and light beams as decoration.
- **Acting:** caricature · tears on demand · sighs nobody wrote · repeated blinking · a frozen listener · the wrong mouth speaking.
- **Physics:** morphing · wrong reaction to a hit · changes of size · movement in the wrong direction · objects through objects · damage that disappears.

**Frequent causes:**

| Defect | Usual cause | Fix |
|---|---|---|
| Different face or clothes in each clip | The prompt describes instead of binding | Remove the description, name the image |
| The same person twice | No identifiers in a group shot | One distinguishing feature each |
| Wrong hands | Nobody said what they do | State what each hand holds |
| Rushed dialogue | Over the word budget | Split the clip |
| Something moves by itself | Not locked | "Parked and static" |
| Each clip looks like another film | The grade wording changes | Paste the same sentence |

**Four steps:**

1. **Name what broke**, in one concrete sentence with its second: "at 0:04 the hand passes through the cup".
2. **Ask why.** Which input caused it: reference, location, blocking, prompt, duration, model?
3. **Change that input.** A flaw that is already in the reference is not fixed with words.
4. **One change per run.** With two, you do not know which one worked.

If the same defect survives three targeted changes, move to ADVANCED CONTROL, or to the shot's plan B.

---

## TAKES, EDIT AND FINISH

- **Draft low, finish only the winners.** Final resolution is paid only for takes that survive in the locked cut.
- **A clip is a take, not a shot.** It is rarely used whole. With locked assets, shot 1 of take A cuts to shot 3 of take B: before regenerating, check whether the missing piece already exists in another take.
- **Edit while generating.** Each take goes to the timeline as soon as it finishes. That is where missing beats show.
- **Trim both ends.** Most clips lose half a second to a second of dead frames at head and tail.
- **Edit plan before the fine cut:** cut list (clip, trim, transition: hard, J or L cut, and why), sound map (ambience bed, spot effects with their second, where silence falls) and music cues (where it starts, where it stops, and which moments go **without** music).
- **Sound in layers:** level and clean dialogue, continuous ambience under everything, spot effects, then music. Ask the video model for ambience and effects but no music, so the score stays under control.
- **Finish in this order:** pick takes → edit → sound effects → music → color → upscale.
- **Color.** Current models deliver balanced color: there is no need to ask for a flat or log image. One grade across the whole piece joins takes from different runs.
- **Keep a log of mistakes** with the fix that worked, and read it before the next piece.
- **Retest habits.** Every rule here depends on the models of its time. When a new one arrives, repeat the test that justified the rule before keeping it.

---

## LAUNCH (when the piece is published online)

- Title that promises a feeling or a question; a description of about three sentences that does not give away the ending; credits.
- One thumbnail style for the whole series: same layout and type, two to four words.
- Three to five vertical shorts, each opening on its strongest frame and pointing to the full piece.

---

## CHECKLIST

**Assets**
- Everything seen in more than two shots has its own approved, tagged, versioned image?
- Edits made in one pass from the original, or masked?
- Each location: motivated light, anchor, three-quarter angle, reverse view, test clip?

**Characters and shots**
- Face chosen from several, wardrobe cast apart, one sheet per story state?
- Video ID when voice and behavior matter?
- Dialogue within the word budget, and the pre-flight passed clip by clip?
- Every shot with size and angle, action, line and seconds?

**Control and finish**
- After two or three equal failures, changed the tool and not the adjectives?
- Diagnosis in order (integrity, logic, cinema), one change per run?
- Drafts first, final only for the locked cut?
- Sound effects, music and one single grade?

---

## CREDITS

Method adapted from "AI Filmmaking: The $2M Pipeline" (Higgsfield workshop breakdown, December 2026). The text was rewritten and generalized for Openfield. The script-to-clips step, the pre-flight, the cause table and the launch notes come from "AI Film Workflow" by @sketchyphenomena, the wardrobe section from "High Fashion" by @dash_directed, and the scale section from "The Scale Blueprint" by @funnyuniverse (Higgsfield blog, December 2026). Figures are the authors' own and have not been verified here.
