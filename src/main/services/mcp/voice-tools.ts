import { notifyAssetsChanged } from '../../ipc/assets'
import { ELEVEN_TAG_SYNTAX } from '../voice-tags'
import {
  MUSIC_MAX_SECONDS,
  MUSIC_MIN_SECONDS,
  USD_PER_LINE,
  USD_PER_MUSIC_SECOND,
  VIDEO_TO_MUSIC_MAX_DESCRIPTION,
  VIDEO_TO_MUSIC_MAX_SECONDS,
  VIDEO_TO_MUSIC_MAX_TAGS,
  VIDEO_TO_MUSIC_MAX_VIDEOS,
  VOICE_DEFAULTS,
  VOICE_DESIGN_MAX_TEXT,
  VOICE_DESIGN_MIN_DESCRIPTION,
  VOICE_DESIGN_MIN_TEXT,
  composeMusic,
  creditsPerChar,
  designVoice,
  hasElevenLabsKey,
  saveDesignedVoice,
  lastVoiceSettings,
  listVoices,
  probeVideoInputs,
  synthesizeSpeech,
  videoToMusic,
  type VoiceSettings,
} from '../voice-service'
import { type McpTool, ToolInputError, READ_ONLY, GENERATE, str, num, optStr } from './types'

/*
 * Voice lines through ElevenLabs (the app's Voice Studio integration) for agents: list the voices,
 * estimate a batch, and generate it into the library, one asset per line.
 */

const ELEVEN_VOICE_ID = /^[A-Za-z0-9]{16,32}$/
const MAX_LINES = 40

function requireKey() {
  if (!hasElevenLabsKey()) throw new ToolInputError('ElevenLabs has no API key in the app: add it in Providers.')
}

const unit = (v: any, name: string, min = 0, max = 1) => {
  if (v === undefined) return undefined
  const n = num(v, NaN)
  if (!Number.isFinite(n) || n < min || n > max) throw new ToolInputError(`${name} must be between ${min} and ${max}`)
  return n
}

export function getVoiceTools(): McpTool[] {
  return [
    {
      name: 'voice_list',
      title: 'List ElevenLabs voices',
      description: 'List the ElevenLabs voices this account can use (its custom, designed, cloned and saved voices), optionally searching the public Voice Library too. Use the id as voice_id in voice_generate.',
      inputSchema: {
        type: 'object',
        properties: {
          search: { type: 'string', description: 'Name or description text' },
          language: { type: 'string', description: 'ISO-639-1, e.g. es' },
          gender: { type: 'string', enum: ['female', 'male', 'neutral'] },
          include_library: { type: 'boolean', description: 'Also search the public Voice Library (default false)' },
          page_size: { type: 'number', minimum: 1, description: 'Default 50, max 100' },
        },
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY, openWorldHint: true },
      handler: async (args) => {
        requireKey()
        const voices = await listVoices({
          search: optStr(args.search),
          language: optStr(args.language),
          gender: optStr(args.gender),
          includeLibrary: args.include_library === true,
          pageSize: args.page_size !== undefined ? num(args.page_size, 50) : undefined,
        })
        return { count: voices.length, voices }
      },
    },
    {
      name: 'voice_generate',
      title: 'Generate voice lines (ElevenLabs)',
      description: 'Text-to-speech with ElevenLabs, one library audio asset per line (prompt = the line, model_used = elevenlabs:<voice_id>, so the Timeline treats them as voices for autoducking). Several lines per call, generated in order; a failing line is reported and the rest still run. Settings default to those of the latest line made with the same voice (else eleven_v4, stability 0.5, similarity 0.75, style 0, speed 1). Spends the user\'s ElevenLabs credits: call with estimate_only: true first to get characters, credits and the estimated cost without generating. eleven_v4_turbo has ~100 ms latency and half the price per character of eleven_v4. Expression: ' + ELEVEN_TAG_SYNTAX,
      inputSchema: {
        type: 'object',
        properties: {
          voice_id: { type: 'string', description: 'ElevenLabs voice id (voice_list)' },
          lines: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              properties: {
                text: { type: 'string' },
                name: { type: 'string', description: 'Optional file name for the asset, e.g. reel_l03' },
              },
              required: ['text'],
              additionalProperties: false,
            },
            description: `Up to ${MAX_LINES} lines`,
          },
          model: { type: 'string', description: 'ElevenLabs model id, e.g. eleven_v4, eleven_v4_turbo, eleven_v3, eleven_multilingual_v2, eleven_flash_v2_5' },
          language_code: { type: 'string', description: 'ISO-639-1 language to enforce (models that support it)' },
          stability: { type: 'number', minimum: 0, description: '0..1' },
          similarity_boost: { type: 'number', minimum: 0, description: '0..1' },
          style: { type: 'number', minimum: 0, description: '0..1 (style exaggeration)' },
          speed: { type: 'number', minimum: 0.7, description: '0.7..1.2' },
          use_speaker_boost: { type: 'boolean' },
          estimate_only: { type: 'boolean', description: 'Only return characters, credits and estimated cost; nothing is generated or charged' },
        },
        required: ['voice_id', 'lines'],
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        const voiceId = str(args.voice_id).trim()
        if (!ELEVEN_VOICE_ID.test(voiceId)) throw new ToolInputError(`'${voiceId}' does not look like an ElevenLabs voice id; find one with voice_list`)
        const lines: { text: string; name?: string }[] = args.lines
        if (lines.length > MAX_LINES) throw new ToolInputError(`voice_generate takes at most ${MAX_LINES} lines per call`)
        lines.forEach((l, i) => { if (!str(l.text).trim()) throw new ToolInputError(`lines[${i}].text is empty`) })

        const inherited = lastVoiceSettings(voiceId)
        const settings: VoiceSettings = {
          ...VOICE_DEFAULTS,
          ...(inherited ?? {}),
          ...(optStr(args.model) ? { model: str(args.model) } : {}),
          ...(args.stability !== undefined ? { stability: unit(args.stability, 'stability')! } : {}),
          ...(args.similarity_boost !== undefined ? { similarityBoost: unit(args.similarity_boost, 'similarity_boost')! } : {}),
          ...(args.style !== undefined ? { style: unit(args.style, 'style')! } : {}),
          ...(args.speed !== undefined ? { speed: unit(args.speed, 'speed', 0.7, 1.2)! } : {}),
          ...(typeof args.use_speaker_boost === 'boolean' ? { useSpeakerBoost: args.use_speaker_boost } : {}),
        }
        const characters = lines.reduce((n, l) => n + l.text.length, 0)
        const estimate = {
          lines: lines.length,
          characters,
          estimatedCredits: Math.ceil(characters * creditsPerChar(settings.model)),
          estimatedUsd: Math.round(lines.length * USD_PER_LINE * 1000) / 1000,
        }
        if (args.estimate_only === true) {
          return { voiceId, settings, settingsFrom: inherited ? 'latest line with this voice' : 'defaults', ...estimate, note: 'Nothing was generated. Call again without estimate_only to run it.' }
        }
        requireKey()

        const results: any[] = []
        for (const [i, line] of lines.entries()) {
          try {
            const r = await synthesizeSpeech({ text: line.text, voiceId, languageCode: optStr(args.language_code), settings, name: optStr(line.name) })
            results.push({ index: i, text: line.text, ...r, estimatedUsd: USD_PER_LINE })
          } catch (err: any) {
            results.push({ index: i, text: line.text, error: err?.message || String(err) })
            // A bad key or voice fails every line the same way: stop instead of repeating it
            if (/API key|voice_not_found|not found|401/i.test(String(err?.message))) break
          }
        }
        try { notifyAssetsChanged() } catch {}
        const ok = results.filter((r) => r.assetId)
        return {
          voiceId,
          settings,
          generated: ok.length,
          failed: results.length - ok.length + (lines.length - results.length),
          totalSeconds: Math.round(ok.reduce((s, r) => s + (r.durationSeconds ?? 0), 0) * 1000) / 1000,
          creditsUsed: ok.every((r) => r.creditsUsed !== null) ? ok.reduce((s, r) => s + r.creditsUsed, 0) : null,
          estimate,
          results,
          next: 'Place them with timeline_add_clips (asset_id per line); timeline_autoducking ducks the music under them.',
        }
      },
    },
    {
      name: 'voice_design',
      title: 'Design a voice from a description (ElevenLabs Voice Design)',
      description: `Create a new voice from a text description with ElevenLabs Voice Design, like Voice Studio → Diseñar voz. Returns a few preview takes, each saved in the library as an audio asset the user can listen to (model_used = elevenlabs-design:<generated_voice_id>). Describe age, gender, accent, timbre, pace and character (at least ${VOICE_DESIGN_MIN_DESCRIPTION} characters); text is what the previews say (${VOICE_DESIGN_MIN_TEXT}–${VOICE_DESIGN_MAX_TEXT} characters, in the language the voice will speak), auto-written when omitted. A preview is not usable yet: let the user pick one, then save it with voice_design_save to get a voice_id for voice_generate. Spends the user's ElevenLabs credits.`,
      inputSchema: {
        type: 'object',
        properties: {
          description: { type: 'string', description: 'The voice: age, gender, accent, timbre, pace, character' },
          text: { type: 'string', description: `Sample the previews speak, ${VOICE_DESIGN_MIN_TEXT}–${VOICE_DESIGN_MAX_TEXT} characters. Default: auto-generated` },
          model: { type: 'string', description: 'Voice design model id (default eleven_ttv_v3)' },
          guidance_scale: { type: 'number', minimum: 0, description: 'How closely to follow the description (higher = closer, may sound less natural)' },
          loudness: { type: 'number', description: '-1..1, 0 ≈ -24 LUFS' },
          seed: { type: 'number', minimum: 0 },
        },
        required: ['description'],
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        const description = str(args.description).trim()
        if (description.length < VOICE_DESIGN_MIN_DESCRIPTION) throw new ToolInputError(`description needs at least ${VOICE_DESIGN_MIN_DESCRIPTION} characters`)
        const text = optStr(args.text)?.trim()
        if (text && (text.length < VOICE_DESIGN_MIN_TEXT || text.length > VOICE_DESIGN_MAX_TEXT)) {
          throw new ToolInputError(`text must be between ${VOICE_DESIGN_MIN_TEXT} and ${VOICE_DESIGN_MAX_TEXT} characters (it has ${text.length})`)
        }
        requireKey()
        const r = await designVoice({
          description,
          text,
          modelId: optStr(args.model),
          guidanceScale: args.guidance_scale !== undefined ? num(args.guidance_scale, NaN) : undefined,
          loudness: args.loudness !== undefined ? unit(args.loudness, 'loudness', -1, 1) : undefined,
          seed: args.seed !== undefined ? num(args.seed, 0) : undefined,
        })
        try { notifyAssetsChanged() } catch {}
        return {
          ...r,
          description,
          next: 'Let the user listen to the preview assets and pick one, then call voice_design_save with its generatedVoiceId.',
        }
      },
    },
    {
      name: 'voice_design_save',
      title: 'Save a designed voice (ElevenLabs)',
      description: 'Save one voice_design preview as a permanent voice in the user\'s ElevenLabs account (it takes one of the account\'s voice slots) and return its voice_id for voice_generate. Previews expire, so save soon after designing.',
      inputSchema: {
        type: 'object',
        properties: {
          generated_voice_id: { type: 'string', description: 'generatedVoiceId of the chosen voice_design preview' },
          name: { type: 'string', description: 'Name of the voice in the account' },
          description: { type: 'string', description: 'The description used in voice_design' },
        },
        required: ['generated_voice_id', 'name', 'description'],
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        const name = str(args.name).trim()
        if (!name) throw new ToolInputError('name is empty')
        const generatedVoiceId = str(args.generated_voice_id).trim()
        if (!generatedVoiceId) throw new ToolInputError('generated_voice_id is empty')
        const description = str(args.description).trim()
        if (description.length < VOICE_DESIGN_MIN_DESCRIPTION) throw new ToolInputError(`description needs at least ${VOICE_DESIGN_MIN_DESCRIPTION} characters`)
        requireKey()
        const r = await saveDesignedVoice({ name, description, generatedVoiceId })
        return { ...r, next: 'Use voiceId as voice_id in voice_generate.' }
      },
    },
    {
      name: 'music_generate',
      title: 'Generate music (ElevenLabs Music)',
      description: `Compose one music track with ElevenLabs Music, like the composer's ElevenLabs Music model, into the library as an audio asset (model_used = elevenlabs:music, kind music, so the Timeline treats it as background music for ducking). duration_seconds sets the exact length (${MUSIC_MIN_SECONDS}–${MUSIC_MAX_SECONDS} s). Describe genre, instruments, tempo, mood and a time-coded structure in the prompt; do not name real artists or copyrighted works. Spends the user's ElevenLabs credits: estimate_only: true returns the estimated cost without generating. Takes up to a few minutes.`,
      inputSchema: {
        type: 'object',
        properties: {
          prompt: { type: 'string', description: 'Style, instruments, tempo, mood and structure of the track' },
          duration_seconds: { type: 'number', minimum: MUSIC_MIN_SECONDS, description: `Track length in seconds, ${MUSIC_MIN_SECONDS}–${MUSIC_MAX_SECONDS}` },
          model: { type: 'string', description: 'ElevenLabs music model id (default music_v2)' },
          force_instrumental: { type: 'boolean', description: 'Guarantee no vocals' },
          name: { type: 'string', description: 'Optional file name for the asset, e.g. ep1_theme' },
          estimate_only: { type: 'boolean', description: 'Only return the estimated cost; nothing is generated or charged' },
        },
        required: ['prompt', 'duration_seconds'],
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        const prompt = str(args.prompt).trim()
        if (!prompt) throw new ToolInputError('prompt is empty')
        const seconds = num(args.duration_seconds, NaN)
        if (!Number.isFinite(seconds) || seconds < MUSIC_MIN_SECONDS || seconds > MUSIC_MAX_SECONDS) {
          throw new ToolInputError(`duration_seconds must be between ${MUSIC_MIN_SECONDS} and ${MUSIC_MAX_SECONDS}`)
        }
        const estimate = { durationSeconds: seconds, estimatedUsd: Math.round(seconds * USD_PER_MUSIC_SECOND * 1000) / 1000 }
        if (args.estimate_only === true) {
          return { ...estimate, note: 'Nothing was generated. Call again without estimate_only to run it.' }
        }
        requireKey()
        const r = await composeMusic({
          prompt,
          durationSeconds: seconds,
          modelId: optStr(args.model),
          forceInstrumental: args.force_instrumental === true,
          name: optStr(args.name),
        })
        try { notifyAssetsChanged() } catch {}
        return {
          ...r,
          estimate,
          next: 'Place it with timeline_add_clips on an audio track; timeline_autoducking or timeline_set_ducking lowers it under the voices.',
        }
      },
    },
    {
      name: 'video_to_music',
      title: 'Score videos with music (ElevenLabs Video to Music)',
      description: `Compose music that follows one or more library videos with ElevenLabs Video to Music. Up to ${VIDEO_TO_MUSIC_MAX_VIDEOS} videos (200 MB and ${VIDEO_TO_MUSIC_MAX_SECONDS} s combined) are joined in the given order and scored as one piece, so the track lasts about as long as the videos together. add_sfx also adds sound effects matched to the picture; separate_tracks returns music and effects as two assets instead of one mix. Results go to the library as audio assets (model_used elevenlabs:music, or elevenlabs:sfx for a separate effects track). Spends the user's ElevenLabs credits; ElevenLabs publishes no separate Video to Music price, so estimate_only: true returns an estimate at the ElevenLabs Music rate without generating. Takes up to several minutes.`,
      inputSchema: {
        type: 'object',
        properties: {
          video_asset_ids: { type: 'array', minItems: 1, items: { type: 'string' }, description: `Library video asset ids, in playback order (up to ${VIDEO_TO_MUSIC_MAX_VIDEOS})` },
          description: { type: 'string', description: `Optional description of the music: genre, instruments, mood, arc (up to ${VIDEO_TO_MUSIC_MAX_DESCRIPTION} characters). Do not name real artists or copyrighted works.` },
          tags: { type: 'array', items: { type: 'string' }, description: `Optional style tags, e.g. upbeat, cinematic (up to ${VIDEO_TO_MUSIC_MAX_TAGS})` },
          use_audio_as_reference: { type: 'boolean', description: 'Take genre, BPM, instruments and mood from the videos\' own audio' },
          add_sfx: { type: 'boolean', description: 'Also add sound effects matched to the picture' },
          separate_tracks: { type: 'boolean', description: 'Return music and sound effects as separate assets (with add_sfx)' },
          name: { type: 'string', description: 'Optional file name for the asset(s), e.g. ep1_score' },
          estimate_only: { type: 'boolean', description: 'Only check the videos and return the estimated cost; nothing is generated or charged' },
        },
        required: ['video_asset_ids'],
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        const ids: string[] = Array.isArray(args.video_asset_ids) ? args.video_asset_ids.map((v: any) => str(v).trim()).filter(Boolean) : []
        if (ids.length === 0) throw new ToolInputError('video_asset_ids is empty')
        if (ids.length > VIDEO_TO_MUSIC_MAX_VIDEOS) throw new ToolInputError(`video_to_music takes at most ${VIDEO_TO_MUSIC_MAX_VIDEOS} videos`)
        const tags: string[] = Array.isArray(args.tags) ? args.tags.map((t: any) => str(t).trim()).filter(Boolean) : []
        if (tags.length > VIDEO_TO_MUSIC_MAX_TAGS) throw new ToolInputError(`tags takes at most ${VIDEO_TO_MUSIC_MAX_TAGS} entries`)
        const description = optStr(args.description)?.trim()
        if (description && description.length > VIDEO_TO_MUSIC_MAX_DESCRIPTION) throw new ToolInputError(`description takes at most ${VIDEO_TO_MUSIC_MAX_DESCRIPTION} characters`)

        let videos
        try {
          videos = await probeVideoInputs(ids)
        } catch (err: any) {
          throw new ToolInputError(err?.message || String(err))
        }
        const seconds = Math.round(videos.reduce((n, v) => n + v.seconds, 0) * 1000) / 1000
        const estimate = {
          videos: videos.length,
          videoSeconds: seconds,
          estimatedUsd: Math.round(seconds * USD_PER_MUSIC_SECOND * 1000) / 1000,
          pricingNote: 'ElevenLabs publishes no Video to Music price; estimated at the ElevenLabs Music per-second rate',
        }
        if (args.estimate_only === true) {
          return { ...estimate, note: 'Nothing was generated. Call again without estimate_only to run it.' }
        }
        requireKey()
        const r = await videoToMusic({
          videoAssetIds: ids,
          description,
          tags,
          useAudioAsReference: args.use_audio_as_reference === true,
          addSfx: args.add_sfx === true,
          separateTracks: args.separate_tracks === true,
          name: optStr(args.name),
        })
        try { notifyAssetsChanged() } catch {}
        return {
          ...r,
          estimate,
          next: 'Place the track(s) with timeline_add_clips on an audio track starting where the first video starts; timeline_autoducking lowers the music under the voices.',
        }
      },
    },
  ]
}
