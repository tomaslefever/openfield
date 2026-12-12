---
name: avatar-creator
description: >
  Talking avatar workflow: a real person (with their consent) or an invented presenter who speaks to camera with their own voice in reels, ads and explainers. Use whenever the user wants an avatar, a talking head, a presenter, a spokesperson, a doctor / founder / expert "speaking" in a video, lip-sync, or a reel where someone talks to camera with a cloned voice. Covers the material to collect, cleaning the original voice (Adobe Podcast Enhance or the Seed Audio separation API), character sheet and keyframes, the two voice routes (voice reference in the video model, or cloned TTS + audio-driven avatar), testing models on one shot, checking each take with a transcription, b-roll, the timeline (captions, end card, music with ducking) and costs.
---

# Avatar Creator

Make a person speak to camera, with their face and their voice, in short vertical pieces. A 55 s reel with six talking takes and two b-roll shots cost about USD 3 in video (HappyWan 480P on APIMart) plus about USD 0.30 in images. Those are the costs of a real reel made in December 2026.

## Rules with the user

- Talk in the user's language, briefly. Prompts stay in English. The spoken lines stay in the language of the piece.
- **Consent first.** If the avatar is a real person, ask whether there is written consent covering their likeness **and** cloning their voice, and for what use (organic, ads, how long). Without it, stop. Never make an avatar of a public figure or of someone who is not the client.
- Every piece shows that it is AI content: Meta's "AI info" label, or a line on screen. In health, legal or financial topics, add the matching disclaimer (e.g. "Información educativa. No reemplaza una consulta médica."). Do not invent figures, results or testimonials.
- Ads on Meta must not state or imply that the viewer has a condition ("¿Te ha pasado…?", "Puede que tengas…"). Keep the organic version and write an ad variant for those lines.
- Before spending, give the model, the seconds and the estimated cost. Before any video, offer 2 or 3 models that fit with their price (per second × seconds), recommend one and wait for the user's choice. Pass their words as user_model_confirmation. Warn before any step over about USD 5.
- **Test one take before the batch** (Step 5). Launch the batch only after the user picks a model.
- There is no MCP tool to cancel a queued task (the queue runs 2 at a time): launch only what was approved.
- Tag everything in the library: "<person>,avatar" plus foto-real / voz-original / voz-limpia / voz-referencia / character-sheet / keyframe / toma / b-roll.

## Step 1. Collect the material

Ask for everything at once, as a checklist. Mark what is still missing and do not start generating until the photos and the voice are in.

**Photos of the person** (4–8, recent, no filters or beauty mode):
- Face from the front in soft light: eyes open, no sunglasses, nothing covering the mouth.
- Three-quarter face, and half-body standing or seated.
- The outfit the avatar will wear (scrubs, suit, brand polo), shown clearly, including details such as embroidery, logo, watch or glasses.
- Resolution at least 1080 px on the short side. A screenshot of a video is a last resort.

**Photos of the place** where the avatar will appear (office, store, consulting room): wide shot, the wall behind the person, and any key objects (equipment, logo on the wall). Real places beat invented ones.

**Original voice:**
- 30 s to 2 min of the person speaking **alone**: no music, no other voices, natural pace, same language and accent as the scripts.
- Ideally several sentences with different intonations (a question, an explanation, something warm), recorded on a phone 15–20 cm from the mouth, in a room with curtains, a sofa or a carpet (less echo).
- WAV or the phone's original file (m4a) is better than an audio forwarded on WhatsApp. If possible, include a transcript.
- Optional: a 10–20 s video of the person talking to camera, to copy their gestures and framing.

**Brand and piece:** script (or topic), format (9:16 / 4:5 / 16:9), target length, logo as a transparent PNG, palette and fonts, end-card information (call to action, locations, website) and the required disclaimers.

Import everything with import_asset into the client's workspace and tag it. A photo pasted mid-turn in chat may not reach disk: ask the user to attach it again in a new message.

## Step 2. Clean the original voice

The video models copy whatever is in the reference: echo, hiss, a fan or background music end up in the avatar's voice. Clean it before anything else and keep the original file.

1. **Recommended: Adobe Podcast "Enhance Speech"** (podcast.adobe.com/enhance). It gives the best result on voices recorded with a phone or in a room with echo, because it rebuilds the voice as if it were a studio microphone. The user does it by hand in the web: there is **no public API** (Adobe has only given access to some partners). Set the strength to 70–90 % (at 100 % it can sound synthetic) and download the WAV. Then import it as "voz-limpia".
2. **Via API inside Openfield: Seed Audio 1.5 separation on APIMart.** Use seed_audio_generate with mode "stem_separation", provider "apimart", audio_asset_id = the original, output_format "wav" and an optional prompt such as "Separate the speaking voice from room noise and background". Price: USD 0.05 per minute **of each track returned**, so a 24 s voice costs about USD 0.04. It returns several assets without names (…_0, …_1): find the voice one with audio_transcribe or by listening, and tag it "voz-limpia". It removes noise, music and other voices; it does not fix echo or a bad microphone, so for that, use Adobe. Tested on 2026-12-12: the noise floor of a voice already cleaned with Adobe went from −74 dB to −99 dB, with the speech intact.
3. Other APIs (not in Openfield yet): ElevenLabs Voice Isolator (/v1/audio-isolation, included in paid plans; on fal.ai `fal-ai/elevenlabs/audio-isolation` at about USD 0.10/min), Cleanvoice and Auphonic.
4. Free and offline, for light hiss: ffmpeg (bundled with Openfield) with `-af "highpass=f=80,afftdn=nf=-25,loudnorm=I=-16:TP=-1.5:LRA=11"`.

Then cut the **voice reference**: 10–15 s of the clean voice, a few full sentences that start and end on a pause. The models accept 2–30 s. Import it and tag it "voz-referencia". Check it with audio_transcribe: if the transcription is not clean, the reference is not clean either.

## Step 3. Character sheet and keyframes

- Character sheet: Nano-Banana 2.1 (MachGen or APIMart), 16:9, 4K, the person's photos as references, with the user's fixed layout (see the notes above, CHARACTER_SHEET_PROMPT). Check identity against the photos (hairline, beard, glasses, moles, outfit details) before going on.
- Keyframes (2K, 9:16): one per framing the script needs, built from the sheet + the place's photos. Usually K1 is half body to camera, K2 is a closer shot explaining, and one keyframe per b-roll shot. Keep the face and the outfit exact, the camera at eye height, phone-on-a-tripod realism, and a clean area at the top and bottom for captions.
- **The user validates the sheet and the keyframes before any video.**

## Step 4. Choose the voice route

**Route A (preferred): the video model speaks with the voice reference.** One generate per take with reference_asset_ids = [keyframe, character sheet, voz-referencia], in that order (Image 1, Image 2, Audio 1). The model generates the lip movements and the voice together, so gestures, breathing and lips match. Models on APIMart with audio reference (supportsAudioRef):

| Model | Max s | USD/s | Notes |
|---|---|---|---|
| HappyWan | 45 | 480P 0.0429 · 720P 0.0857 · 1080P 0.1714 | Said every line right (Spanish, medical terms). Best value. |
| Seedance 2.5 | 30 | 480p 0.0961 · 720p 0.216 · 1080p 0.5346 | Tests always in draft (extra_params {"draft": true}). Mispronounced technical words: climaterio → "clima estéreo", etapa → "esta tapa", resignarte → "resegnarte". |
| MiniMax H3 Max | 15 | 480P 0.0377 · 768P 0.0571 · 1080P 0.128 | Good face; short takes. |
| Kling V4 | 30 | 720p 0.14 · 1080p 0.21 | Alternative with audio reference. |

Prompt template for a talking take (adapt the place, the person and the tone):

```
Vertical 9:16 talking-to-camera video recorded on a good smartphone on a tripod in <place>.
Image 1 is the exact opening shot: recreate its framing, room and lighting.
Image 2 is <name>: keep his/her exact face, hairline, <hair / beard>, <outfit with its details>.
Audio 1 is his/her real voice: he/she speaks with exactly this voice, timbre, pace and <accent> accent.
He/She looks straight into the lens and says in <language>, <tone and gesture>: "<exact line>"
Natural, understated delivery, small natural head movements and blinks, precise lip sync with the words.
Static camera. Only his/her voice and soft room tone: no music, no other voices, no on-screen text, no subtitles.
```

**Route B: cloned TTS + an audio-driven avatar.** Use it when the pronunciation must be exact, when the text is long, or when one audio has to drive a lot of video.
1. cloned_voice_engines shows which engines are available and at what price; then generate each line with cloned_voice_generate. Without a cloning step: Replicate Qwen3-TTS (USD 0.02 per 1,000 characters) and APIMart Seed Audio (USD 0.15 per minute of audio). ElevenLabs IVC needs a paid plan.
2. Animate a portrait with that audio: OmniHuman 2.0 (KIE, USD 0.07/s, 720p, audio of 4–300 s), P-Video 2 Pro Avatar (Pruna), or Sync-3 Lipsync (fal, USD 0.1333/s), which also re-syncs an existing video to a new audio. You can also pass the line's audio as Audio 1 in Route A.
3. It gestures less than Route A. Use the keyframe as the portrait.

## Step 5. Test one take, then the batch

- Pick a short take of 5–7 s that has a hard word in it. Run it in 2–4 models (draft or low resolution), then join the results into one comparison video with the model and price written on each part. Send it to the user and let them pick.
- Split the script into takes of 5–15 s, cutting at the end of a sentence. Each take is one keyframe + one line. Give each take about 1 s more than its line takes to read at a calm pace.
- B-roll (the person listening, a patient, the product, the place): same references without the voice reference, "no speech" in the prompt. The models still make up voices in b-roll (one HappyWan b-roll said "¡suscríbete!"), so **always mute the b-roll** on the timeline.

## Step 6. Check every take

- Transcribe each take (audio_transcribe, or Whisper locally with word timestamps) and compare it with the script, word by word. Regenerate any take with a wrong or mispronounced word, and change only that take (recreate_generation).
- Look at a contact sheet of one frame per second: same face as the sheet, outfit details, no extra fingers, no text on screen, eyes to camera.
- Report honestly what went wrong before showing the takes.

## Step 7. Edit on the timeline

- timeline_create (9:16) in the client's workspace. Avatar takes go on Video 1 in order: trim about 0.05 s at each cut, and add a 0.2 s fade_in on the first. Set the track to role "voice" (timeline_update_track).
- B-roll on a video track above, at volume 0, covering the voice-over lines.
- Subtitles: a caption track in the "social" style, blocks of 4–5 words timed from the transcription's word timestamps, with the text taken from the script (not from the transcription). Titles: a second caption track in the "classic" style with caption_y inside the safe zone (270 px from the top and 670 px from the bottom on 1080×1920).
- End card: a 1080×1920 image with the logo, the call to action and the disclaimer, 3–3.5 s at the end with a 0.3 s fade_in.
- Music: music_generate (ElevenLabs, needs a paid plan). Otherwise use generate with model "flowmusic-lyria-3.5", provider "apimart" and duration = the reel's length (USD 0.06): calm and instrumental, no lead melody over the voice. Check that the result is an audio asset. Put it on Audio 1 at about 0.35 volume with fades, then timeline_set_ducking on that track with voice_track_ids = [Video 1] and amount_db −12 to −14.
- For a presenter on green screen over a background, use the "reel-avatar-recuadro" layout (timeline_list_layouts / timeline_apply_layout).
- Export only when the user asks; usually they review the timeline in the app first.

## Step 8. Report

List what was generated, and include failed and retried takes. Give the actual cost per step (voice cleaning, sheet, keyframes, test, batch, music) against the estimate, the asset ids of the approved takes and of the timeline, and what is still pending (consent, logo, the ad variant of the lines).

Costs of a real reel (Dec 2026, APIMart):

| Step | USD |
|---|---|
| Sheet 4K + 4 keyframes 2K | 0.22 |
| Test, 6 s take in 4 models | 3.70 |
| 7 takes (~60 s) in HappyWan 480P | ~2.60 |
| Voice separation (24 s) | 0.04 |
| Music (Lyria 3.5) | 0.06 |
