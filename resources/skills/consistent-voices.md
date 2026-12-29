---
name: consistent-voices
description: >
  Invented voices that stay the same from line to line, scene to scene and episode to episode, made with Seed Audio 1.5: design each voice from a written description, keep one approved take as its voice master, and speak every later line with that master as the audio reference. Use whenever a piece needs a narrator or characters with a recognisable voice (short dramas and their episodes, series, documentaries, reels with a recurring character, audio for lip-sync), when the user asks for "a voice", a voice-over or a locution with Seed Audio, or when a voice has to come back in a later session. Covers the voice file per character, the master prompt, lines by reference, expression markup, several speakers, WAV / 48 kHz finals, the checks before showing a take and how the lines feed the video clips.
---

# Consistent Voices

Give every character one voice and keep it. Seed Audio 1.5 has no saved voices and no seed: the voice is an audio file. One approved take, the **voice master**, is passed as the reference of every line that character ever speaks.

Measured on APIMart in December 2026 (USD 0.15 per minute of audio): a 25 s master cost about USD 0.06, a line of 8 s about USD 0.02. Two takes of the same description, with no reference, came back with a similar timbre; with the master as reference the user judged the timbre "very similar". The prompt alone is a good start, the reference is what locks it.

## Rules with the user

- Talk in the user's language. Voice descriptions and spoken lines stay in the language of the piece; emotion words and sounds in the markup stay in English.
- **You cannot hear.** A transcript proves the words, not the timbre, the accent or the acting. Every master and every first line of a new kind goes to the user to listen, and their verdict decides.
- One take first, never a batch: one master, wait for the verdict, then lines.
- Before spending, give provider, seconds and estimated cost. Check provider_balances first: a balance of a few cents can be refused even when it covers the take.
- These are invented voices. A real person's voice needs their written consent and follows get_skill("avatar-creator"); never imitate a public figure or a voice the user does not own.
- Tag everything: the master "<character>,voz-referencia", each line "<character>,linea" plus the episode or scene.

## Step 1. Voice file per character

Write it before generating, one per speaking character, and keep it with the piece (the series bible, the production card or the project folder). It is the stable part of the voice:

- **Who:** gender, apparent age, where they are from (a city or region, not just a country) and what they do.
- **Sound:** pitch (low, medium, high), timbre (warm, dry, raspy, bright), pace, diction.
- **Attitude:** how they usually speak, and what this voice never does (never shouts, never sounds like an advert).
- **Voice description:** one or two sentences made from the above. It is reused word for word in every prompt.

If the character already has a character file, take the voice from it; do not invent a second personality.

## Step 2. Design the voice master

One generation with seed_audio_generate (mode text_to_audio), no reference. The prompt has four parts, in the language of the piece:

1. **Recording frame:** voice only, no music, no effects, no ambience, recorded in a studio booth, dry and close. A master with music or room sound carries it into every line.
2. **Who speaks:** the voice description from the file.
3. **Delivery and what to avoid:** the character's neutral register, the one they speak in most of the time.
4. **The words, in quotes.** Seed Audio only speaks quoted text.

The master text:

- **20 to 28 seconds.** References accept 2 to 30 s, so a master under 30 s is used whole. About 55 words at a calm pace gives 25 s.
- Neutral emotion: a master recorded shouting or crying makes every later line lean that way.
- Several sentence shapes: a long sentence with commas, an enumeration, a short closing sentence, and a question if the character asks them.
- Words that belong to the accent: places, names and turns of phrase from where the character is from. Write numbers as words.
- Not a line from the script: the master is a neutral reading, kept for the whole series.

MP3 is the default output and is enough for a master. If the user is unsure, generate one more take with the same prompt and let them compare; then tag the chosen one and write its asset id in the voice file.

## Step 3. Speak the lines with the master as reference

Every line: seed_audio_generate (text_to_audio) with reference_audio_asset_ids: [master] and a prompt that names it "Audio 1":

1. "With the same voice as Audio 1: same timbre, same age, same accent."
2. The recording frame again (voice only, dry, no music).
3. The delivery of this line (see Step 4).
4. The words, in quotes.

- **Always the master, never an earlier line.** A line carries its own emotion; used as a reference it becomes the new normal and the voice drifts.
- Pace and level move between takes: the same text came back at 22 s and at 27 s, and at −17 and −16.5 LUFS with peaks up to −0.5 dBFS. State the pace in the prompt, and level the lines in the edit.
- A take cannot be re-exported. Better quality is a new generation: output_format "wav" and sample_rate 48000 (fal, APIMart, BytePlus; KIE has no sample rate) for lines that go into a final mix. In the test the gain came from the missing compression; there was little content above 16 kHz.
- No seed exists on any provider, so the same call gives a new reading each time. Keep the takes the user approves.

## Step 4. Expression

Seed Audio does not read ElevenLabs-style tags such as [laughs]. Its prompt has its own markup:

- **Emotion and delivery in parentheses after the speaker**, in English: `Narrator (weary, almost whispering): "…"`. Useful words: gentle, steady, tense, weary, mocking, breathless, surprised, hesitant, amused.
- **Vocal sounds in angle brackets, where they happen**, in English: `<a soft sigh>`, `<a soft chuckle>`, `<an involuntary laugh>`, `<a gasp of surprise>`, `<a deep breath>`, `<a slow exhale>`, `<sobbing>`, `<soft throat clearing>`. They can sit inside the quoted line.
- **Labels in square brackets** order a longer prompt: `[Speakers]`, `[Timeline]`, `[Pause]`, `[Ending]`, and `[Background]`, `[Music]`, `[Sound Effect]` when the audio is a whole scene.
- **Timing:** `[0.5s:6s]` before a line fixes when it is said.
- Add the sentence "Only the quoted lines are read; names, labels and directions are not." In a test on APIMart the markup was performed, not spoken.

```
With the same voice as Audio 1: same timbre, same age, same accent. Voice only, no music, no effects, no ambience, dry studio sound. Only the quoted lines are read; names, labels and directions are not.
[Timeline]
Narrator (weary, almost whispering): "<line one> <a soft sigh> <line one continues>"
[Pause]
Narrator (amused): <a soft chuckle> "<line two>"
```

Dialogue lines stay dry: music, ambience and effects are added on the timeline, where they can be mixed and ducked. Ask Seed Audio for a full scene with background and music only when the audio itself is the piece.

## Step 5. Several speakers

Up to 6 reference audios: pass each character's master in a fixed order and say in the prompt which speaker uses which ("Ana speaks with the voice of Audio 1, Bruno with the voice of Audio 2"), then name the speaker before each quoted line.

- Default: **one speaker per generation.** Each line can then be replaced, timed and levelled on its own.
- One generation for a whole exchange only when the overlap and rhythm between the voices matter more than control. This route has not been run live in Openfield: test one short exchange and let the user hear it before planning an episode on it.

## Step 6. Episodes and video

- Keep a **voice table** for the series: character, voice description, master asset id. Every episode and every session starts from that table; a master is never regenerated because it is easy to.
- Per episode: script, then the lines of each clip, one generation per line, named so they sort (`ep01_c03_l02_ana`). Check each line, then place it on the timeline as soon as it is ready.
- Lines for lip-sync: pass the line's audio in reference_asset_ids of the clip, next to the first frame, the character sheet and the location, and write the clip prompt with the skill of the video model. The clip lasts the line plus about one second.
- When the video model speaks the lines itself, pass the master as that clip's audio reference and repeat the voice description word for word, so the model hears the voice instead of guessing it.

## Checks before showing a take

1. Duration: a master between 20 and 30 s; a line close to what the clip needs.
2. Words: transcribe it (audio_transcribe) and compare with the text. Markup must not appear in the transcript.
3. Format: the file is what was asked for (WAV, sample rate).
4. Level: note it if a take is much louder or peaks near 0 dBFS.
5. Then send the audio to the user and say plainly what you could not judge: timbre, accent, acting.

## Other engines

- **A voice that must be saved once and reused by id:** ElevenLabs. voice_design gives previews from a description, voice_design_save keeps one, voice_generate speaks with it. Eleven v3, v4 and v4 Turbo read free-form tags in square brackets: [whispers], [laughs], [sarcastic].
- **A real person's voice, with consent:** cloned_voice_create and cloned_voice_generate. Each voice reports its own tagSyntax; Qwen3-TTS reads no tags.
- Tags are not portable: a tag written for one engine is spoken aloud or ignored by another. Rewrite the line when the engine changes.
