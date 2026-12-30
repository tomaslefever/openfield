import * as fs from 'fs'
import * as path from 'path'
import { app } from 'electron'
import { type McpTool, ToolInputError, ToolContent, READ_ONLY, str, num, optStr } from './types'
import { markSkillRead } from './skill-gate'

/**
 * Writing skills the bridge serves to agents: method documents (resources/skills/*.md) that
 * tell an agent HOW to write a piece, as opposed to the prompt library's per-shot templates.
 * They are exposed three ways so every MCP client can reach them: the get_skill /
 * short_drama_ideas tools, skill:// resources and MCP prompts.
 *
 * The .md files are kept verbatim from their source; OPENFIELD_NOTES maps their Higgsfield
 * vocabulary onto Openfield's models and tools.
 */

export const SKILL_IDS = ['short-drama-screenwriter', 'seedance-2-5-prompt-writer', 'ugc-reel-creator', 'avatar-creator', 'storyboard', 'camera-moves', 'explainer-video', 'film-production', 'talking-video-editor', 'motion-design', 'animated-shorts', 'happywan-prompt-writer', 'image-director', 'vertical-framing', 'consistent-voices'] as const
export type SkillId = (typeof SKILL_IDS)[number]

const SKILL_TITLES: Record<SkillId, string> = {
  'short-drama-screenwriter': 'Short Drama Screenwriter',
  'seedance-2-5-prompt-writer': 'Seedance 2.5 Prompt Writer',
  'ugc-reel-creator': 'UGC Reel Creator',
  'avatar-creator': 'Avatar Creator',
  storyboard: 'Storyboard',
  'camera-moves': 'Camera Moves',
  'explainer-video': 'Explainer Video (code-drawn motion graphics)',
  'film-production': 'Film Production (assets, control, take diagnosis)',
  'talking-video-editor': 'Talking Video Editor (real footage)',
  'motion-design': 'Motion Design (launch videos, UI, trailers)',
  'animated-shorts': 'Animated Shorts (grey box first)',
  'happywan-prompt-writer': 'HappyWan Prompt Writer (Wan 4.0)',
  'image-director': 'Image Director (single images)',
  'vertical-framing': 'Vertical Framing (9:16 reels, shorts and covers)',
  'consistent-voices': 'Consistent Voices (Seed Audio 1.5 voice masters)',
}

/**
 * Engine of the explainer-video skill (github.com/doorlessai/explainer-video, MIT). It is not
 * bundled: the skill installs it once in the user's cache. Commands below were tested on
 * Windows 11 on 2026-12-15 (engine commit 94d8889).
 */
const EXPLAINER_NOTES = [
  '## Openfield notes (read first)',
  '',
  'The skill below is the engine author\'s method, kept verbatim. These notes say how to run it from Openfield and override it where they differ.',
  '',
  '### When to use it',
  '- Explainers, data stories, maps, diagrams, product or app launches, kinetic type and motion graphics, in 16:9 or 9:16. Everything is drawn in code (HTML + Canvas + Three.js) and rendered locally, so it costs USD 0 in generation: no cost confirmation is needed, only render time.',
  '- Not for photoreal people, places or products: those go through generate (see the storyboard, ugc-reel-creator and avatar-creator skills). Both can meet on the timeline: render the explainer, import it and cut it with generated clips.',
  '- The styles are named after YouTube channels as a visual reference only. Never put a channel\'s name, logo or branding in a delivery, and do not present the piece as theirs.',
  '',
  '### Engine setup (once per machine, PowerShell)',
  'EXPLAINER_ROOT is `$env:USERPROFILE\\.cache\\doorlessai\\explainer-video`. If it has no `core\\runtime\\stage.js`, tell the user you will download the engine (about 220 MB, MIT) and install its dependencies, then:',
  '```powershell',
  '$E = "$env:USERPROFILE\\.cache\\doorlessai\\explainer-video"',
  'git clone --depth 1 https://github.com/doorlessai/explainer-video.git $E',
  'npm --prefix $E install',
  'python -m venv "$E\\.venv"',
  '& "$E\\.venv\\Scripts\\python.exe" -m pip install numpy scipy pillow edge-tts',
  '# The engine calls "python3", "ffmpeg" and "ffprobe" by name: put all three in one folder.',
  'Copy-Item "$E\\.venv\\Scripts\\python.exe" "$E\\.venv\\Scripts\\python3.exe"',
  'Copy-Item "$env:LOCALAPPDATA\\Programs\\openfield\\resources\\app.asar.unpacked\\node_modules\\ffmpeg-static\\ffmpeg.exe" "$E\\.venv\\Scripts\\"',
  '```',
  '- Pillow is needed by the QA step although the skill does not list it.',
  '- On Windows `python3` is a Microsoft Store alias that fails: that is why python.exe is copied as python3.exe inside the venv.',
  '- ffprobe does not ship with Openfield. If `ffprobe -version` fails, ask the user to install FFmpeg (`winget install --id Gyan.FFmpeg -e`) or to give you an ffprobe.exe to copy into `$E\\.venv\\Scripts`. Without ffprobe, tts_align.py does not fail: it silently writes a voiceless track and reports `"engine": "offline-fallback"`. Check that field every time.',
  '- Chrome or Edge must be installed (the renderer finds them; CHROME_PATH overrides).',
  '- Before every run in a new shell: `$env:PATH = "$E\\.venv\\Scripts;$env:PATH"`.',
  '',
  '### Running it on Windows (overrides Steps 4 and 5)',
  '`node core/build-film.mjs …`, `node core/render/readcheck.mjs …` and `node core/render/render-video.mjs …` do NOTHING on Windows: they exit 0 with no output, because their entry check compares against a POSIX file:// URL. Import their functions instead, from EXPLAINER_ROOT:',
  '```powershell',
  'node --input-type=module -e "import {pathToFileURL as u} from \'node:url\'; const m = await import(u(process.cwd()+\'/core/build-film.mjs\').href); console.log(JSON.stringify(await m.buildCompleteFilm({ target: process.argv[1], aspect: \'16:9\', fps: 30, outMp4: process.argv[2], withVoice: false })))" "<project folder or style id>" "<out.mp4>"',
  '```',
  '- `core/render/readcheck.mjs` exports `runReadcheck({ target, aspects: [\'16:9\', \'9:16\'], samples: 6 })` (the QA gate; buildCompleteFilm also runs it unless skipQa). `core/render/render-video.mjs` exports `renderExplainer({ target, aspect, fps, duration, outMp4, audioPath })`; without audioPath the MP4 is silent.',
  '- target is a style id (renders its demo) or a project folder holding index.html. Keep each project in its own folder (the production\'s folder when there is one), never inside the engine.',
  '- Render time measured: a 24 s 1080p film took 3.5 min with QA and voice; 8 s took 24 s without QA. Tell the user before long renders.',
  '',
  '### Voice in Spanish (or any language but English and Chinese)',
  'buildCompleteFilm reads the narration with tts_align.py but cannot pick the voice: for any lang other than en / zh it uses the English voice. For Spanish render the picture with withVoice: false and make the voice one of these ways:',
  '1. Free: `python3 core/audio/tts_align.py --script-file narration.txt --lang es --voice es-CL-LorenzoNeural --out-wav voice.wav --out-json captions.json --out-srt captions.srt` (other edge-tts voices: es-CL-CatalinaNeural, es-MX-…, es-ES-…). captions.json has word timings for the scene windows and drawCaptions.',
  '2. Studio voice: voice_generate, cloned_voice_generate or seed_audio_generate in Openfield (the user\'s production panel may fix the voice model: follow it), then audio_transcribe for word timings and write them to captions.json as [{ start, end, text }].',
  'Write the voice first and time the scenes to it. Then either mix in the engine (`python3 core/audio/mix_master.py --duration <s> --bgm <bed> --events-json events.json --voice voice.wav --out mix.wav`, then renderExplainer with audioPath: "mix.wav"), or render silent and put voice, music and ducking on an Openfield timeline (timeline_add_clips, timeline_autoducking, timeline_add_captions). On-screen text goes in the user\'s language.',
  '',
  '### Explaining by simulating (continuous zoom and similar)',
  '- When the idea is about scale or a process, consider ONE unbroken camera move from a familiar start to the end point (a forest to one atom), each level appearing inside the previous one, with a small on-screen scale or label so the viewer always knows where they are. Simulate the thing instead of drawing arrows about it.',
  '- Keep the science accurate, cite the source and list for the user every place where it was simplified. Look at a still every 2 seconds of the film, not only two or three frames.',
  '- A photoreal version made with a video model is the library prompt "of:guide-scale-dive"; it cannot hold exact labels, so add those on the timeline or in code. For a story with a character inside the answer: get_skill("animated-shorts").',
  '',
  '### Into Openfield',
  '- import_asset the MP4 (and its poster) into the active workspace and tag it with update_assets ("explainer,<project>"); cut, caption and export with the timeline_* tools.',
  '- Extract two or three frames with ffmpeg and look at them before delivering, as Step 5 says.',
  '- When a production panel is connected (Kanvid MCP), read its documentation first (listar_documentacion): its edit types, review steps and naming apply to these pieces too. A first version with still frames and temporary voice is a draft; register each render as a version there.',
].join('\n')

const IDEA_BANK_HEADING = 'Idea bank'

/**
 * The user's fixed character-sheet layout: Nano-Banana 2.1,
 * 16:9, 4K, the user's photos of the character attached as references. {{brief}} is the character.
 */
export const CHARACTER_SHEET_PROMPT =
  'Layout 4 views: a head-and-shoulders portrait, a full-body front view, a full-body side view plus a three-quarter standing view, ' +
  'on a plain gray background, soft even studio light. Same face, body, hair and outfit in every view. ' +
  'Photorealistic, natural skin texture, 85mm look. Keep the character at the same scale in the three full-body views. {{brief}}'

/** Reels / videos with characters: what becomes a reference and how a clip uses its first frame */
export const CHARACTER_VIDEO_RULES = [
  'REFERENCES AS ELEMENTS: in any reel or video with characters, every recurring character (people, animals, mascots) gets a character sheet BEFORE any shot: ' +
    `generate it with Nano-Banana-2.1 (MachGen), aspect_ratio 16:9, resolution 4K, the user's photos of the character as reference_asset_ids, and this exact prompt with {{brief}} filled in: "${CHARACTER_SHEET_PROMPT}" ` +
    '(for animals, "hair and outfit" means fur, markings, collar and harness). Every location gets an empty view of the place and every object that must look the same in every shot (product, logo, bag, vehicle) gets its own image. ' +
    'Save them as references, not as loose images: tag them in the library (e.g. "<name>,character-sheet") with update_assets. The user\'s layout above wins over any library character-sheet template.',
  'FIRST FRAME AS A REFERENCE (preferred): always generate each shot\'s first frame (an image made from the character, location and object references) and have the user validate it, then make the video in reference mode with that frame as ONE MORE reference next to the character sheets, location and objects of the shot. ' +
    'This is the preferred route because the video keeps seeing the character sheets and location, so identity and brand details stay consistent. ' +
    'Pinning the frame as the start frame (FF / image-to-video) is still allowed: use it when the user asks, when the model has no reference mode, or when a shot must open on that exact frame. ' +
    'generate: pass the frame in reference_asset_ids together with the sheets, location and objects (first frame first), not in start_frame_asset_id, and name them in the prompt in that load order (image 1 = the first frame: match its framing, people and light; image 2 = the character sheet…). ' +
    'With references and no start/end frame, generate runs MachGen video models in reference mode (R2V) when the model supports it.',
].join('\n')

const OPENFIELD_NOTES: Record<SkillId, string> = {
  'camera-moves': [
    '## Openfield notes (read first)',
    '',
    '- This skill only covers the camera. The rest of the prompt comes from the skill of the piece: get_skill("seedance-2-5-prompt-writer") for any Seedance prompt, get_skill("storyboard", style) for the shot list, get_skill("short-drama-screenwriter") for episodes.',
    '- One move at a time: section returns just that block, e.g. get_skill("camera-moves", section: "WHIP PAN"). Read the whole skill once when planning a sequence.',
    '- For everyday moves (dolly, truck, crane, tilt, arc…) use the prompt library entry "of:hf-camera-move-library" (get_library_prompt).',
    '- The moves were designed for Seedance 2.6; the text also works as a starting point for Seedance 2.5, Kling and other video models, but results vary. Check get_service_models for what is available, confirm the model and cost with the user, and test one take of the hardest move before the batch.',
    '- Attach the shot\'s approved first frame, character sheets, vehicle or product views and location in reference_asset_ids. The first frame must match where the move STARTS (e.g. the wide view for a drone dive, the hood of the car behind for a transfer).',
  ].join('\n'),
  'explainer-video': EXPLAINER_NOTES,
  'motion-design': [
    '## Openfield notes (read first)',
    '',
    '- This skill directs; it does not render. Render in code with the engine of get_skill("explainer-video") (its Openfield notes cover setup and Windows) or with Remotion if the project already uses it. Then import_asset the MP4. Code scenes cost USD 0 in generation.',
    '- The Openfield timeline cuts, layers, keyframes position and zoom, and mixes audio; animated type, UI and 3D are rendered outside and imported.',
    '- Curves: get_skill("motion-design", section: "EASING") returns the easing catalog alone, tagged by character (elegant, modern, playful…), job (enter, exit, move, camera…) and animation principle (anticipation, follow-through…). Choose by tag before writing any animation in code, and say in the storyboard which family the piece uses.',
    '- Generated shots (rooms, characters, inserts): references first, then 2 or 3 video models with total cost and wait for the choice; one generation for the first try. The two-mood transition needs a model with first AND last frame (start_frame_asset_id plus the end frame): check get_service_models. It is the case where pinning frames is right. Make the "after" room as one edit of the "before" image. Library prompts: "of:guide-motion-storyboard-frame", "of:guide-room-after", "of:guide-room-transition", "of:guide-vector-element", "of:guide-vector-scene". In code, the explainer engine has a halftone editorial style ready (vox-halftone).',
    '- Sound: sfx_generate for each hit, music_generate or the user\'s track. When a Blender MCP is connected, real 3D scenes can be built there.',
  ].join('\n'),
  'image-director': [
    '## Openfield notes (read first)',
    '',
    '- Decide with this skill, then look for a base in the library (search_prompt_library with type image): "of:guide-sketch-to-photo", "of:guide-editorial-ordinary-place", "of:guide-impossible-space", "of:img-photoreal-candid", "of:fashion-editorial".',
    '- Models: check get_service_models. Photographic look: Nano Banana, "Soul Cinema (Higgsfield)" or Seedream; long exact text: GPT Image, Ideogram. When unsure, one image in two models and compare with preview_assets, after saying the cost.',
    '- References go in reference_asset_ids in the order the prompt numbers them. Test at 1K and repeat the chosen one at final size.',
    '- If the image is a frame of a piece, use get_skill("storyboard", style); if it is a reference (character, place, object, outfit), get_skill("film-production"); if it is a phone selfie, get_skill("ugc-reel-creator").',
  ].join('\n'),
  'vertical-framing': [
    '## Openfield notes (read first)',
    '',
    '- Applies to every image or keyframe generated with aspect_ratio "9:16" (also "1:2" and "2:3"), together with the skill of the piece (image-director, storyboard, ugc-reel-creator, short-drama-screenwriter). This skill decides the framing; the other one decides the rest.',
    '- Master then reframe: generate the wide master with aspect_ratio "16:9", wait for it to finish (a pending asset is refused as a reference), then pass its asset id first in reference_asset_ids and write "Image 1". Say the cost of both images before generating.',
    '- Real photographs of objects go in with import_asset and reference_asset_ids too; download them only with the user\'s permission and keep author, license and link.',
    '- Test at 1K or 2K with count 1 and look at the result with preview_assets before a batch: a rotated or stacked frame is visible at thumbnail size.',
    '- Not yet tested on video models: the VIDEO section is direction, not a measured result.',
  ].join('\n'),
  'happywan-prompt-writer': [
    '## Openfield notes (read first)',
    '',
    '- Models: "HappyWan" and "HappyWan Prime" on KIE, fal, APIMart and MachGen; edit and extend variants on KIE, fal and APIMart. In Openfield both stop at 1080p. Read get_service_models for ids and prices, offer 2 or 3 models with the total cost and wait for the choice.',
    '- References: pass them in reference_asset_ids in the order the prompt numbers them and write "Image 1", "Video 1", "Audio 1". The approved first frame is one more image, never start_frame_asset_id, when there are other references.',
    '- COST OF THE DRAFT METHOD: input video seconds are billed too, at the rate of the output resolution (Prime: 60 % of it; MachGen does not document it). With the KIE list prices, a 45 s take is about USD 2.25 at 480p and USD 9 at 1080p, but the 1080p final with the draft as reference is about USD 18. So for a 1080p final the method pays off from the third try; for a 720p final, from the fifth. If the first or second draft is already good, compare with a direct 1080p take (different performance) or with upscaling the draft. Always recalculate with current prices.',
    '- The method was described on Higgsfield and has not been tested here: do the first one with a short clip (about 10 s) before a 45 s take.',
    '- Verified here (APIMart, standard, 720p, December 2026): 45 s with 7 image references and 8 timed shots, cuts within 0.5 s of the requested time and both sets held; with one image and 9 cuts, mostly followed, but a corkscrew opening move came out almost static. Waiting time from 10 to 30 minutes.',
    '- The first try of a new prompt is one generation. A complete example to adapt: library prompt "of:guide-happywan-scene". Failed takes: get_skill("film-production", section: "TAKE DIAGNOSIS").',
    '',
    CHARACTER_VIDEO_RULES,
  ].join('\n'),
  'animated-shorts': [
    '## Openfield notes (read first)',
    '',
    '- Grey box: Three.js rendered locally (the engine of get_skill("explainer-video") can render it) or Blender when a Blender MCP is connected. USD 0 in generation. import_asset the MP4 and put it on a timeline with the voice: it is the animatic, and each finished take replaces its stretch as soon as it is ready.',
    '- The grey box is the guide for timing and staging, not a reference for the look. This does not contradict the previs of get_skill("film-production", section: "ADVANCED CONTROL"): only when a camera path keeps failing from text is a clean grey clip passed as a video reference, declared for camera and blocking only.',
    '- Voice: voice_generate, cloned_voice_generate or seed_audio_generate; audio_transcribe for the timings.',
    '- Recurring characters: the user\'s 4-view sheet in the rules below, once per character. Finished frames: generate with the sheet and the location as references; library prompt "of:guide-short-finished-frame".',
    '- Video: "Muse Video 2" (KIE, MachGen, fal, APIMart) makes 4 to 30 s at 720p with sound and takes up to 20 images and 5 audios as references, so it fits the one-take route; it has no draft mode. The price per second changes a lot between providers and some prices are promotions: read get_service_models, give the total for the whole film and wait for the choice. Offer 2 or 3 models; the first try is one generation.',
    '- Ready prompts: "of:guide-one-take-shots" (timed shots), "of:guide-one-take-voice" (over a finished voice), "of:guide-continuous-explainer" (no cuts) and "of:guide-scene-clip" (one scene). Pass the images in the order the prompt numbers them.',
    '- 720p output: upscale only the final version, after telling the cost.',
    '',
    CHARACTER_VIDEO_RULES,
  ].join('\n'),
  'talking-video-editor': [
    '## Openfield notes (read first)',
    '',
    '- Bring the recording in with import_asset. Word timings: timeline_autocaptions (call it with estimate_only first, it spends the user\'s credits), then timeline_get with include_words; audio_transcribe gives timed segments.',
    '- What the timeline does: cuts (timeline_split_clip, timeline_update_clip), push-ins, pans, cards with rounded corners and picture-in-picture (timeline_set_composite with motion keyframes), captions, music with ducking (timeline_set_ducking), export only when the user asks. Keep the recording on its own track with role voice, and inserts on a video track above it at volume 0.',
    '- What it does not do: cut a person out of a video, titles behind the head, 3D camera or animated type. Render those outside in code (Remotion, or the engine of get_skill("explainer-video")) and bring them back with import_asset, or simplify: title in the empty space, photo as a card. "Remove Background" in the catalog is for still images only.',
    '- Inserts: generate, with sharp frames of the recording as reference_asset_ids. Offer 2 or 3 video models with the total cost and wait for the choice; the first insert is one generation. Lips over the real audio: pass the exact audio excerpt as reference on a model that accepts it, or a lip-sync model such as "Sync-3 Lipsync (Fal)". Write Seedance prompts with get_skill("seedance-2-5-prompt-writer").',
    '- Downloading archive photos needs the user\'s OK; keep author, license and link with the asset.',
  ].join('\n'),
  'film-production': [
    '## Openfield notes (read first)',
    '',
    '- This skill covers assets, control of difficult shots, diagnosis and finish. The script comes from get_skill("short-drama-screenwriter"), the shot list and frames from get_skill("storyboard", style), Seedance prompts from get_skill("seedance-2-5-prompt-writer") and signature moves from get_skill("camera-moves"). One part at a time: section "LOCATIONS", "SCALE", "CHARACTERS", "WARDROBE", "ADVANCED CONTROL", "TAKE DIAGNOSIS"…',
    '- Character sheet: the user\'s 4-view layout in the rules below is the default and wins. The three-panel variant cut at the neck is a remedy to PROPOSE when a face drifts in wide shots; make it only if the user agrees, and keep both sheets tagged.',
    '- Assets: save the approved ones with update_assets tags in a fixed order, "<name>,<character-sheet|location|prop>,<state or direction>,<version>" (e.g. "leo,character-sheet,flamethrower,v2"). In prompts, name references by their load order in reference_asset_ids, not by tag.',
    '- Image models by job: photographic looks, faces and swatches with "Soul Cinema (Higgsfield)" or "Soul Image 2.0 (Higgsfield)"; layout, clay and edits with "Seedream 5.5" (KIE, up to 3K, or APIMart). Without a Higgsfield key, test a swatch on the models available and compare. Check get_service_models.',
    '- Production sheet: a Markdown file in the project folder is enough, because generate takes the prompt and the references directly; there is no copy and paste to organize. Clip limits differ by model (Seedance 2.5: 30 s, HappyWan: 45 s): use the real one, not a fixed 20 s.',
    '- Negatives: where the model or its skill asks for positive phrasing (Seedance), write the pre-flight locks as what must be seen ("each hand holds one cup"), not as a list of exclusions.',
    '- One-pass edits: to redo an edit, call recreate_generation on the edit that started from the original, or generate with the ORIGINAL asset as the reference, never the last edited version. Masks: mask_asset_id works on KIE with Nano Banana 3 (white = area to edit) and GPT Image 2.6 Flare / Sunburst (transparent = area to edit).',
    '- Video ID, Prop ID, previs and handheld references are video assets: import_asset when made outside, then reference_asset_ids. Not every model accepts video references, and the number and length allowed vary by model and provider, as may the price: check get_service_models before planning around them. The voice can also go as a separate audio reference.',
    '- Ready prompts in the library (get_library_prompt): "of:guide-location-three-quarter", "of:guide-location-reverse", "of:guide-location-test-clip", "of:guide-clay-layout", "of:guide-material-swatch", "of:guide-clay-recombine", "of:guide-casting-closeup", "of:guide-video-id", "of:guide-prop-id", for monumental places "of:guide-massive-world" and "of:guide-massive-world-move", for looks "of:guide-outfit-sheet", "of:guide-world-plate", "of:guide-room-to-world" and "of:guide-look-clip", and, only as the agreed remedy, "of:guide-sheet-single-face".',
    '- Previs: when a Blender MCP is connected, block and render the grey-box there; otherwise use Three.js or ask the user for the clip.',
    '- Costs: a casting batch, a location test and a video ID are all spending. State the model, the count and the estimated cost, and wait for a yes; the first try of any new video prompt is one generation. Drafts and finals follow the draft-mode rule of the Seedance skill.',
    '- Edit: put each finished take on the timeline as soon as it is ready (timeline_add_clips). SFX with sfx_generate, music with music_generate or the user\'s track. When a production panel (Kanvid) is connected, its documentation rules the stages and approvals.',
    '',
    CHARACTER_VIDEO_RULES,
  ].join('\n'),
  'short-drama-screenwriter': [
    '## Openfield notes (read first)',
    '',
    'This skill was written for Higgsfield. In Openfield the same package is built with generate (images and clips) and a timeline (timeline_* tools):',
    '',
    '- **Idea bank:** call short_drama_ideas (filter by engine, starred_only, query) instead of reading the whole bank.',
    '- **Story, cast, continuity, scenes:** write the full screenplay of the output template (logline, cast with a voice description per character, locations, props, clip breakdown), show it to the user and wait for their approval before generating anything.',
    '- **Asset prompts → references:** characters, locations and story props become library images made with generate and tagged with update_assets (e.g. "Lucy,character-sheet", "CastingRoom,location"), never untagged loose images. The character sheet follows the user\'s layout below, NOT Step 4\'s sheet (no blank face). Each location is the empty three-quarter location view. Model mapping: Soul 2.0 → "Soul Image 2.0 (Higgsfield)" or "Nano-Banana-2.1 (MachGen)"; GPT Image 2 → "GPT Image 2"; Seedream 5.0 edit → "Seedream 5 Pro I2I"; Soul Cinema → "Soul Cinema (Higgsfield)". A changed look (hair down, new outfit) is its own tagged sheet, e.g. "Lucy (hair down)". Face / outfit option rounds can be run with generate count: 4.',
    '- **Clips:** one video per clip of 4–30 s (Seedance 2.5 range). Generate its first frame (FIRST FRAME AND SPATIAL BLOCKING) as an image, have the user validate it, then generate the clip with the full Seedance 2.5 prompt and the frame plus the clip\'s character sheets, location and props in reference_asset_ids (reference mode). Use start_frame_asset_id only when the user asks or the clip must open on that exact frame. Write every clip prompt with the seedance-2-5-prompt-writer skill (get_skill).',
    '- **Video model:** "Seedance 2.5 (MachGen)" is the cheapest route (draft 480p for review takes, then the final).',
    '- **Voices:** every speaking character gets a voice master before any clip: read get_skill("consistent-voices") and follow it (voice file, one approved master per character with seed_audio_generate, the master\'s asset id kept in a voice table that every episode reuses). Then either make each line from its master and pass the line\'s audio in reference_asset_ids as the clip\'s lip-sync reference, or let Seedance speak the lines with the master as that clip\'s audio reference and the voice description repeated word for word. Do not leave a voice to the video model alone: nothing ties one clip\'s voice to the next. voice_generate and cloned_voice_generate stay available for voices saved by id.',
    '- **Camera:** dialogue stays simple (static, slow push). For chases, arrivals, reveals and cliffhangers pick one move from get_skill("camera-moves").',
    '- **@references:** in the prompts, name references in reference_asset_ids load order (@image1, @image2 …) and only the ones on screen in that clip.',
    '- **Locations and failed takes:** check each location (motivated light, anchor, three-quarter angle, reverse view) and diagnose failed takes with get_skill("film-production").',
    '- **Generate and revise:** a failed take gets one targeted change in its prompt and a regeneration of that clip only (recreate_generation with overrides).',
    '- **Delivery:** assemble the approved clips in order on a timeline (timeline_create, timeline_add_clips, captions if wanted) and export it with timeline_export. Talk to the user in their language; prompts stay in English.',
    '',
    CHARACTER_VIDEO_RULES,
  ].join('\n'),
  'seedance-2-5-prompt-writer': [
    '## Openfield notes (read first)',
    '',
    '- Seedance 2.6 and other Seedance versions: use this same structure, and check get_service_models for their limits.',
    '- Openfield models: "Seedance 2.5 (MachGen)" (T2V / I2V / R2V, 4–30 s, 480p/720p/1080p, aspect 16:9 9:16 1:1 4:3 3:4; I2V follows the input frame), also "Seedance 2.5 (Fal)", "Seedance 2.5 (APIMart)" and "Seedance 2.5 (Higgsfield)".',
    '- @tags: with generate, references are passed as reference_asset_ids in load order, so name them @image1 @image2 … in that order unless the user named them.',
    '- Before writing, also check the prompt library (search_prompt_library with model "seedance") for a matching template and adapt it inside this block structure.',
    '- Acting (overrides the "muscle movement" rule and its checklist line below): give the emotional situation first ("he has just lost his job and hides the panic from his daughter"), then at most one or two visible actions the shot needs. A list of facial muscles tends to give a stiff caricature. Give the listener something to do as well.',
    '- Multi-shot clips in a new place: open with about 2 s of the wide view (place, positions, light) so the next cuts inherit it; it can be trimmed in the edit. Always write the start state at 0:00 and the end state.',
    '- When a take fails: get_skill("film-production", section: "TAKE DIAGNOSIS"), one change per run. When a camera path or choreography fails two or three times from text, use its "ADVANCED CONTROL" (grey-box previs or another clip as a video reference for motion).',
    '- High-energy or signature camera moves (drone dive, wheel cam, top-down spiral, orbit, push-in through glass, whip pan, vehicle-to-vehicle transfer, dolly zoom, chase cam, free fall): take the camera block from get_skill("camera-moves", section: "<move>"), put it under CAMERA and its FOV under OPTICS.',
    '- Preferred: the first frame is attached as a reference (reference mode) rather than pinned as the start frame: list it in ACTIVE REFERENCES as the composition of the opening frame ("@image1: the first frame, match its framing, positions and light") next to the character sheets and location. Pinning it as the start frame (I2V) stays allowed when the user asks or the shot must open on that exact frame.',
    '- OFFER DRAFT MODE FIRST: before generating any Seedance 2.5 clip at 1080p, ask the user whether they want it as a draft first, and explain why in one or two sentences: a draft is a 480p sample billed at the 480p rate, and its 1080p final is not a new generation but the same clip rendered at full resolution (same prompt, references, seed, motion and audio), so the take they approve in draft is the take they get in 1080p. They only pay 1080p for the takes they keep. If they say yes, call generate with extra_params {"draft": true} (MachGen, APIMart and KIE; Fal and Higgsfield have no draft mode). The final is made from the draft itself with the "Final 1080p" button on the draft asset in Openfield (MachGen and APIMart, which also offers 4K; on KIE, the "Seedance 2.5 Final" model), not by generating again with the same prompt, which would give a different clip. Each draft gets one final, and the provider only keeps a draft for a few days (MachGen and KIE 7, APIMart 3): tell the user to make the finals of the chosen takes within that window. If they prefer to go straight to 1080p, do that without insisting.',
    '',
    CHARACTER_VIDEO_RULES,
  ].join('\n'),
  'ugc-reel-creator': [
    '## Openfield notes (read first)',
    '',
    '- Tools: generate (images and videos), wait_for_tasks, get_asset, import_asset, update_assets (tags, favorites), preview_assets, timeline_* (edit and export). Call search_prompt_library before the first generate (e.g. query "ugc smartphone handheld", model "nano-banana"). Selfie creator: "of:guide-ugc-selfie-portrait", "of:guide-ugc-selfie-video" and "of:guide-ugc-routine-jumpcuts".',
    '- Model ids: images "Nano-Banana-2.1" with provider "machgen"; UGC videos "MiniMax-H3" with provider "machgen" (reference mode when references are attached and no start/end frame); dialogue or long takes "Seedance-2.5" (write those prompts with get_skill("seedance-2-5-prompt-writer")).',
    '- Build the reel with generate + timeline; for a longer piece with dialogue follow get_skill("short-drama-screenwriter").',
    '',
    CHARACTER_VIDEO_RULES,
  ].join('\n'),
  'avatar-creator': [
    '## Openfield notes (read first)',
    '',
    '- This skill is written for Openfield. Tools: import_asset, update_assets, seed_audio_generate (voice cleaning: mode stem_separation), audio_transcribe, cloned_voice_engines / cloned_voice_generate, generate (images, talking takes with an audio reference), wait_for_tasks, recreate_generation, timeline_* (captions, ducking, layouts). Call search_prompt_library before the first generate.',
    '- Prices in the skill are from December 2026: confirm them with get_service_models before quoting. Write long Seedance prompts with get_skill("seedance-2-5-prompt-writer").',
    '',
    CHARACTER_VIDEO_RULES,
  ].join('\n'),
  'consistent-voices': [
    '## Openfield notes (read first)',
    '',
    '- This skill is written for Openfield. Tools: provider_balances, seed_audio_generate (text_to_audio; reference_audio_asset_ids, output_format, sample_rate, estimate_only), wait_for_tasks, get_asset, audio_transcribe, update_assets (tags), timeline_add_clips / timeline_autoducking, and for other engines voice_design / voice_design_save / voice_generate and cloned_voice_*.',
    '- Run live on 2026-12-29: text_to_audio on APIMart, with and without a reference audio, MP3 and WAV at 48 kHz, with the longer prompt form (reference named "Audio 1", emotion in parentheses after a speaker name). The short form the skill now asks for (description, [bracket tag], quote), the KIE, fal and BytePlus routes and several speakers in one generation have not been run: check the first result.',
    '- audio_transcribe runs on the user\'s fal.ai key. When fal has no balance, say so and check the words another way (a local speech-to-text, or the user\'s ear) instead of skipping the check.',
    '- Seed Audio lines are marked as voices for the Timeline, so timeline_autoducking ducks the music under them.',
    '- When a production panel is connected (Kanvid MCP), keep the voice table in the production\'s documents and register approved masters and lines there.',
  ].join('\n'),
  storyboard: [
    '## Openfield notes (read first)',
    '',
    '- This skill is written for Openfield and owns the creative direction of a storyboard: thread, motifs, look, shot list and frames. It comes in two parts: the method every style shares, and one style (get_skill with style: "cinematic", …) that adds the look, the lens and shot language, how things move and the prompt-library entries to open. Agree on the style with the user first; with no style, get_skill returns the method and the list of styles.',
    '- Tools: search_prompt_library / get_library_prompt, generate, wait_for_tasks (preview: true to let the user choose), recreate_generation, update_assets (tags), create_storyboard / create_scenes / generate_scene_image (optional board inside Openfield), timeline_* (animatic).',
    '- Models by level (the skill\'s TWO LEVELS): a QUICK storyboard is made with "Nano-Banana-2.1" (provider "machgen"), 1K, one generation per shot or one board image per scene: fast and cheap, for discussing the idea. An ADVANCED storyboard is made with the newest Seedream available, today Seedream 5.5, up to 10 reference images per frame. Prefer "Seedream 5.5" on KIE (model id "seedream/5-5-text-to-image", provider "kie"; 1K / 1.5K / 2K / 3K, where 3K is 3840×2160 at 16:9 and needs a fixed aspect ratio): compose at 1K, then redo the approved frames at 3K, which is the version used as a video reference. "Seedream 5.5 (APIMart)" (model id "seedream-5-5", provider "apimart") tops out at 2K: use it when the user has no KIE balance or asks for it. Check get_service_models for a newer Seedream before starting and use it if there is one; if the user asks for another model, use theirs. Before writing prompts, search_prompt_library with the model you will use (model "seedream" brings its own templates, e.g. "of:img-seedream-series" for a consistent sequence).',
    '- Character sheets keep the layout and model of the rules below at both levels. Tag every reference with update_assets ("<name>,character-sheet", "<name>,location", "look-pilot", "frame,<scene>.<shot>"), and tag quick frames "storyboard-quick" so they are not mistaken for video references.',
    '- Camera column of the shot list: for action, vehicles, openings, hero moments or reveals in a live-action look, choose from get_skill("camera-moves") and write the move by name, with its plan B when its risk is H. Its block goes into the video prompt later, not into the frame prompt: the frame shows where the move starts.',
    '- References before frames: take the location checks, casting and the clay-and-swatches technique from get_skill("film-production", section: "LOCATIONS" / "CHARACTERS"), and diagnose failed frames and takes with its "TAKE DIAGNOSIS".',
    '- Video: confirm the model with costs first, attach the approved frame as a reference next to the sheets and location, and offer draft mode on Seedance 2.5 before any 1080p take. Every Seedance prompt is written with get_skill("seedance-2-5-prompt-writer").',
    '- Where the documents live: when a production panel is connected (Kanvid MCP: leer_guia, guardar_documento), the shot list and the storyboard are saved there in ITS format: read leer_guia("lista-de-planos") for the file layout, names and approval step, and export each approved frame so it can be attached to the production card. Without a panel, keep the shot list as a Markdown file in the project folder.',
    '',
    CHARACTER_VIDEO_RULES,
  ].join('\n'),
}

// ─── Loading ─────────────────────────────────────────────────

interface Skill {
  id: SkillId
  title: string
  description: string
  body: string
  sections: { heading: string; text: string }[]
}

let skillDir: string | null | undefined
const cache = new Map<SkillId, Skill>()

/** resources/skills, next to the app in dev and under resourcesPath when packaged */
function skillsDir(): string | null {
  if (skillDir !== undefined) return skillDir
  const candidates = [
    path.join(app.getAppPath(), 'resources', 'skills'),
    path.join(process.resourcesPath || '', 'resources', 'skills'),
  ]
  skillDir = candidates.find((d) => fs.existsSync(d)) || null
  return skillDir
}

function parseSkill(id: SkillId, raw: string): Skill {
  const text = raw.replace(/\r\n/g, '\n')
  let body = text
  let description = ''
  const fm = text.match(/^---\n([\s\S]*?)\n---\n/)
  if (fm) {
    body = text.slice(fm[0].length)
    // description is either inline or a folded block (description: >) running until the next key
    const lines = fm[1].split('\n')
    const start = lines.findIndex((l) => l.startsWith('description:'))
    if (start >= 0) {
      const end = lines.findIndex((l, i) => i > start && /^[\w-]+:/.test(l))
      description = [lines[start].replace(/^description:\s*>?/, ''), ...lines.slice(start + 1, end < 0 ? undefined : end)]
        .map((l) => l.trim()).filter(Boolean).join(' ')
    }
  }
  const sections: Skill['sections'] = []
  const parts = body.split(/^(?=## )/m)
  for (const part of parts) {
    const h = part.match(/^## (.+)\n/)
    if (h) sections.push({ heading: h[1].trim(), text: part.trim().replace(/\n+---$/, '') })
  }
  return { id, title: SKILL_TITLES[id], description, body: body.trim(), sections }
}

export function loadSkill(id: SkillId): Skill {
  const hit = cache.get(id)
  if (hit) return hit
  const dir = skillsDir()
  // A skill is one file, or a folder holding its shared method (_base.md) and one file per style
  const file = dir ? [path.join(dir, `${id}.md`), path.join(dir, id, '_base.md')].find((f) => fs.existsSync(f)) || '' : ''
  if (!file) throw new Error(`Skill '${id}' is missing from resources/skills`)
  const skill = parseSkill(id, fs.readFileSync(file, 'utf8'))
  cache.set(id, skill)
  return skill
}

interface SkillStyle {
  id: string
  title: string
  description: string
  body: string
  sections: Skill['sections']
}

/** Styles of a skill kept as a folder: every .md in resources/skills/<id>/ except _base.md. Adding a file adds a style */
export function skillStyles(id: SkillId): SkillStyle[] {
  const dir = skillsDir()
  const folder = dir ? path.join(dir, id) : ''
  if (!folder || !fs.existsSync(folder) || !fs.statSync(folder).isDirectory()) return []
  return fs.readdirSync(folder)
    .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
    .sort()
    .map((f) => {
      const raw = fs.readFileSync(path.join(folder, f), 'utf8').replace(/\r\n/g, '\n')
      const parsed = parseSkill(id, raw)
      const title = raw.match(/^---\n[\s\S]*?^title:\s*(.+)$[\s\S]*?\n---\n/m)?.[1].trim()
      const styleId = f.slice(0, -3).toLowerCase()
      return { id: styleId, title: title || styleId, description: parsed.description, body: parsed.body, sections: parsed.sections }
    })
}

function skillStyle(id: SkillId, v: any): SkillStyle | null {
  const wanted = str(v).trim().toLowerCase().replace(/[\s_]+/g, '-')
  if (!wanted) return null
  const styles = skillStyles(id)
  if (!styles.length) throw new ToolInputError(`Skill '${id}' has no styles`)
  const found = styles.find((s) => s.id === wanted)
  if (!found) throw new ToolInputError(`Unknown style '${v}' for ${id}. Available: ${styles.map((s) => s.id).join(', ')}`)
  return found
}

function skillId(v: any): SkillId {
  const id = str(v).trim().toLowerCase()
  if (!(SKILL_IDS as readonly string[]).includes(id)) {
    throw new ToolInputError(`Unknown skill '${v}'. Available: ${SKILL_IDS.join(', ')}`)
  }
  return id as SkillId
}

/** The text an agent works from: Openfield notes, then the skill (the screenwriter without its idea bank) */
export function skillText(id: SkillId, opts: { section?: string; includeIdeaBank?: boolean; style?: string } = {}): string {
  const skill = loadSkill(id)
  const styles = skillStyles(id)
  const style = skillStyle(id, opts.style)
  const header = `# ${skill.title}${style ? ` · ${style.title}` : ''} (Openfield skill)\n\n${OPENFIELD_NOTES[id]}`
  if (styles.length) {
    if (opts.section) {
      const q = opts.section.toLowerCase()
      const found = [...skill.sections, ...(style?.sections || [])].filter((s) => s.heading.toLowerCase().includes(q))
      if (!found.length) {
        throw new ToolInputError(`No section matching '${opts.section}' in ${id}. Sections: ${[...skill.sections, ...(style?.sections || [])].map((s) => s.heading).join(' | ')}`)
      }
      return `${header}\n\n${found.map((s) => s.text).join('\n\n')}`
    }
    const tail = style
      ? style.body
      : '## Styles\n\nNo style was requested. Ask the user which one they want, then call get_skill again with `style`:\n\n' +
        styles.map((s) => `- **${s.id}** (${s.title}): ${s.description}`).join('\n')
    return `${header}\n\n${skill.body}\n\n---\n\n${tail}`
  }
  if (opts.section) {
    const q = opts.section.toLowerCase()
    const found = skill.sections.filter((s) => s.heading.toLowerCase().includes(q))
    if (!found.length) {
      throw new ToolInputError(`No section matching '${opts.section}' in ${id}. Sections: ${skill.sections.map((s) => s.heading).join(' | ')}`)
    }
    return `${header}\n\n${found.map((s) => s.text).join('\n\n')}`
  }
  const body = opts.includeIdeaBank
    ? skill.body
    : skill.sections.some((s) => s.heading.startsWith(IDEA_BANK_HEADING))
      ? skill.body.split(/^## Idea bank/m)[0].trim() + '\n\n## Idea bank\n\n(100 premises: use short_drama_ideas to browse them.)'
      : skill.body
  return `${header}\n\n${body}`
}

// ─── Idea bank ───────────────────────────────────────────────

const ENGINES: Record<string, string> = {
  cinderella: 'Cinderella',
  love: 'Love against the odds',
  rivalry: 'Rivalry',
  hidden_identity: 'Hidden identity',
  turning_tables: 'Turning the tables',
}

interface Idea {
  number: number
  title: string
  starred: boolean
  engine: string
  premise: string
  feeling: string
  opens_on: string
}

let ideas: Idea[] | null = null

function ideaBank(): Idea[] {
  if (ideas) return ideas
  const bank = loadSkill('short-drama-screenwriter').sections.find((s) => s.heading.startsWith(IDEA_BANK_HEADING))
  const out: Idea[] = []
  let engine = ''
  for (const line of (bank?.text || '').split('\n')) {
    const h = line.match(/^### (.+)/)
    if (h) {
      const name = h[1].toLowerCase()
      engine = Object.keys(ENGINES).find((k) => name.startsWith(ENGINES[k].toLowerCase())) || ''
      continue
    }
    const m = line.match(/^(\d+)\.\s+(★\s+)?\*\*(.+?)\.?\*\*\s+(.+?)\s+\*Feeling:\*\s+(.+?)\s+\*Opens on:\*\s+(.+)$/)
    if (!m) continue
    out.push({ number: Number(m[1]), title: m[3], starred: !!m[2], engine, premise: m[4], feeling: m[5].replace(/\.$/, ''), opens_on: m[6].replace(/\.$/, '') })
  }
  ideas = out
  return out
}

// ─── Tools ───────────────────────────────────────────────────

export function getSkillTools(): McpTool[] {
  return [
    {
      name: 'get_skill',
      title: 'Get writing skill',
      description:
        'Read one of Openfield\'s writing skills, the method to follow before writing: "short-drama-screenwriter" (AI short dramas / micro-dramas / series episodes: idea scoring, four-part episode, cast and voices, character-sheet and location prompts, clip breakdown, generate-and-revise loop, output template) and "seedance-2-5-prompt-writer" (every Seedance 2.5 video prompt: block structure, references, FOV table, timed cuts, positive locks, checklist) and "ugc-reel-creator" (UGC reels / social videos with a recurring character and a brand: brief, character sheet and location references, phone-shot keyframes the user validates, a selfie-creator route for someone filming themselves with or without a product, videos in reference mode with first frame + character + location, timeline edit, cost report) and "avatar-creator" (a real person or presenter speaking to camera with their own voice: material checklist and consent, cleaning the original voice with Adobe Podcast Enhance or the Seed Audio separation API, voice reference, character sheet and keyframes, voice in the video model vs cloned TTS + lip-sync, one-take model test, transcription check, b-roll, captions, end card, music with ducking, costs) and "storyboard" (an approved script becomes a directed piece: narrative thread, visual motifs, look and fidelity blocks, shot list with size, camera, generation mode, risk and plan B, transitions, reference plan, look pilot frame, frame batches, animatic, at two levels: quick boards with Nano-Banana 2.1 and advanced ones with the newest Seedream; pass `style` for the look, e.g. "cinematic" with its lens and camera emulation) and "camera-moves" (ten high-impact camera moves as reusable blocks: drone dive, wheel cam, top-down spiral, orbit, push-in through glass, whip pan, vehicle-to-vehicle transfer, dolly zoom, chase cam, free fall; when to use each, FOV and mm, height, distance, risks, and how to order them into a sequence) and "explainer-video" (explainers, data stories, maps, diagrams, launches and motion graphics drawn in code with a local engine of 132 styles, 16:9 or 9:16, voice, captions and -14 LUFS mix, USD 0 in generation: engine setup on Windows, scene authoring, readcheck QA, render, Spanish voice and import into Openfield) and "film-production" (cinematic scenes and short films: order of work, locked and versioned assets, location checks, clay and swatches, casting, video ID and prop ID, grey-box previs and camera maps, script-to-clips word budget, continuity pre-flight, monumental scale, wardrobe and fashion looks, three-level diagnosis of takes that look generated, edit and finish) and "talking-video-editor" (the user\'s own recording of someone talking becomes a vertical reel or a YouTube opening: tight cut, word-locked beats, titles, archive, capped generated inserts, frame check) and "motion-design" (launch videos, SaaS and UI animation, game trailers, 3D product spots: brief, six-scene storyboard, stills first, motion rules, high-energy preset, flat vector editorial look, two-mood room transition, revisions) and "animated-shorts" (vertical animated Shorts with a story: cartoon in a real world, blocky "in this town" stories, a character inside the answer; premise, script, three plans, whole film as a free grey-box animatic, finished frames, then separate clips or one timed 30 s take) and "happywan-prompt-writer" (every HappyWan / Wan 4.0 prompt: up to 45 s with many timed shots, reference roles, block structure, draft-then-final method with its real cost) and "image-director" (any single image: intention, moment, viewpoint, register, light, own palette, believable skin and materials, from a hand sketch) and "consistent-voices" (invented voices that stay the same across lines, scenes and episodes with Seed Audio 1.5: voice file per character, voice master, lines by audio reference, expression markup, several speakers, WAV / 48 kHz finals, checks). ' +
        'The skill of the model comes first: Seedance → seedance-2-5-prompt-writer, HappyWan → happywan-prompt-writer, lip-sync and avatar models → avatar-creator, Seed Audio voices → consistent-voices; then the skill of the piece. ' +
        'Read the screenwriter before writing any short drama, the Seedance writer before writing any Seedance prompt, the UGC creator before any UGC reel or social video, the avatar creator before any avatar, talking head or lip-sync piece, and the storyboard skill, with the style the user wants, before turning a script into a shot list, storyboard frames or keyframes. Read the camera-moves skill when planning or prompting action, chases, vehicles, trailers or any cinematic sequence with a strong camera. Read the explainer-video skill before making an explainer or motion-graphics piece drawn in code. Read the film-production skill before building locations, characters and props for a scene or film, and whenever a take fails or looks generated. Read the talking-video-editor skill before editing footage the user recorded. Read the motion-design skill before a launch video, UI animation, trailer or 3D product spot. Read the animated-shorts skill before an animated Short with a story. Read the vertical-framing skill before any 9:16 image or keyframe (reels, shorts, stories, vertical covers): the frame is written as a slice with its four edges, never as a wide scene made to fit. Read the consistent-voices skill before designing the voice of a narrator or a character, before any seed_audio_generate voice line and before the voices of a short drama or series. section returns only the sections whose heading contains that text.',
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', enum: [...SKILL_IDS] },
          section: { type: 'string', description: 'e.g. "Step 6", "Output template", "WHIP PAN", "OPTICS", "TAKE DIAGNOSIS", "CHECKLIST"' },
          style: { type: 'string', description: 'Only for "storyboard": the look to direct in, e.g. "cinematic". Omit it to get the shared method plus the list of available styles.' },
        },
        required: ['name'],
        additionalProperties: false,
      },
      annotations: READ_ONLY,
      handler: async (args) => {
        const id = skillId(args.name)
        markSkillRead(id)
        return new ToolContent([{ type: 'text', text: skillText(id, { section: optStr(args.section), style: optStr(args.style) }) }])
      },
    },
    {
      name: 'short_drama_ideas',
      title: 'Short drama idea bank',
      description:
        'Browse the 100 original short-drama premises of the screenwriter skill: number, title, engine (cinderella, love, rivalry, hidden_identity, turning_tables), premise, the feeling underneath and the peak to open on. ★ starred ones are the strongest first episodes. ' +
        'With no idea from the user, score candidates with the skill\'s six criteria, pitch the top three and recommend one. #1 (Soul Angel) only when the user wants to recreate that episode.',
      inputSchema: {
        type: 'object',
        properties: {
          engine: { type: 'string', enum: Object.keys(ENGINES) },
          starred_only: { type: 'boolean' },
          query: { type: 'string', description: 'Words to match in title, premise, feeling or opening' },
          limit: { type: 'number', minimum: 1, description: 'Default 20' },
        },
        additionalProperties: false,
      },
      annotations: READ_ONLY,
      handler: async (args) => {
        const words = str(args.query).toLowerCase().split(/\s+/).filter(Boolean)
        const list = ideaBank().filter((i) =>
          (!args.engine || i.engine === args.engine) &&
          (!args.starred_only || i.starred) &&
          words.every((w) => `${i.title} ${i.premise} ${i.feeling} ${i.opens_on}`.toLowerCase().includes(w)))
        const limit = Math.max(1, num(args.limit, 20))
        return { total: list.length, ideas: list.slice(0, limit) }
      },
    },
  ]
}

// ─── Resources and MCP prompts ───────────────────────────────

export function skillResources() {
  return SKILL_IDS.flatMap((id) => [
    {
      uri: `skill://${id}`,
      name: id,
      title: `${SKILL_TITLES[id]} skill`,
      description: (() => { try { return loadSkill(id).description } catch { return SKILL_TITLES[id] } })(),
      mimeType: 'text/markdown',
    },
    ...(() => { try { return skillStyles(id) } catch { return [] } })().map((s) => ({
      uri: `skill://${id}/${s.id}`,
      name: `${id}/${s.id}`,
      title: `${SKILL_TITLES[id]} skill · ${s.title}`,
      description: s.description,
      mimeType: 'text/markdown',
    })),
  ])
}

export function readSkillResource(uri: string): string | null {
  const m = uri.match(/^skill:\/\/([^/?#]+)(?:\/([^/?#]+))?$/)
  if (!m || !(SKILL_IDS as readonly string[]).includes(m[1])) return null
  const id = m[1] as SkillId
  markSkillRead(id)
  return skillText(id, { includeIdeaBank: true, style: m[2] })
}

const PROMPTS = [
  {
    name: 'short_drama',
    title: 'Write a short drama episode',
    description: 'Write an AI short drama episode, from no idea to ready-to-generate references and clips, with the Short Drama Screenwriter and Seedance 2.5 Prompt Writer skills.',
    arguments: [
      { name: 'idea', description: 'The premise, or empty to pick from the idea bank', required: false },
      { name: 'format', description: 'Aspect ratio, e.g. 9:16 or 16:9', required: false },
      { name: 'length', description: 'Episode length, e.g. "2 min"', required: false },
    ],
  },
  {
    name: 'seedance_prompt',
    title: 'Write a Seedance 2.5 prompt',
    description: 'Turn a shot, scene or script beat into a single standalone Seedance 2.5 prompt.',
    arguments: [
      { name: 'shot', description: 'What happens in the shot or scene', required: true },
      { name: 'references', description: 'The @tags or assets available, if any', required: false },
    ],
  },
]

export function listSkillPrompts() {
  return PROMPTS
}

export function getSkillPrompt(name: string, args: Record<string, any>) {
  const message = (text: string) => ({ role: 'user', content: { type: 'text', text } })
  if (name === 'short_drama') {
    markSkillRead('short-drama-screenwriter')
    markSkillRead('seedance-2-5-prompt-writer')
    const brief = [
      'Write a short drama episode following the two skills below.',
      `Idea: ${str(args.idea).trim() || 'none yet: pick from the idea bank with short_drama_ideas (score, pitch the top three, recommend one).'}`,
      `Format: ${str(args.format).trim() || 'choose and state it'} · Length: ${str(args.length).trim() || 'about two minutes'}`,
      'Build it with generate and a timeline as the Openfield notes say, and stop for my approval after the script.',
    ].join('\n')
    return {
      description: PROMPTS[0].description,
      messages: [message(`${brief}\n\n${skillText('short-drama-screenwriter')}\n\n---\n\n${skillText('seedance-2-5-prompt-writer')}`)],
    }
  }
  if (name === 'seedance_prompt') {
    const shot = str(args.shot).trim()
    if (!shot) throw new ToolInputError('Missing required argument \'shot\'')
    const refs = str(args.references).trim()
    markSkillRead('seedance-2-5-prompt-writer')
    return {
      description: PROMPTS[1].description,
      messages: [message(`Write one Seedance 2.5 prompt for this shot following the skill below.\nShot: ${shot}${refs ? `\nReferences: ${refs}` : ''}\n\n${skillText('seedance-2-5-prompt-writer')}`)],
    }
  }
  return null
}
