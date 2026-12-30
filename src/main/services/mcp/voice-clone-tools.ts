import crypto from 'crypto'
import { clonedVoiceTagSyntax } from '../voice-tags'
import os from 'os'
import path from 'path'
import fs from 'fs/promises'
import { execFile } from 'child_process'
import { promisify } from 'util'
import { notifyAssetsChanged } from '../../ipc/assets'
import { getFFmpeg } from '../ffmpeg'
import {
  CLONE_ENGINES, CLONE_LANGUAGES, createClonedVoice, deleteClonedVoice, hasFalKey, listCloneEngines, listClonedGenerations,
  listClonedVoices, synthesizeClonedSpeech, transcribeReference,
} from '../voice-clone-service'
import { transcribeFile } from '../transcription-service'
import { assetMediaPath } from '../../ipc/transcription'
import { readSetting } from '../../ipc/helpers'
import { type McpTool, ToolInputError, READ_ONLY, DESTRUCTIVE, GENERATE, str, optStr } from './types'

/*
 * Lines in the user's cloned voices (Voice Studio → Clonar voz: fal Qwen3-TTS 1.7B, Replicate
 * Qwen3-TTS, ElevenLabs Instant Voice Cloning or BytePlus Seed TTS 3.0) for agents, and cloning
 * itself: a library asset or a local file becomes a voice, once the caller states that the user
 * owns the voice or has the speaker's permission.
 */

const MAX_LINES = 40

function requireKey() {
  if (!hasFalKey()) throw new ToolInputError('fal.ai has no API key in the app: add it in Providers.')
}

const KEY_BY_PROVIDER: Record<string, string> = { fal: 'falApiKey', replicate: 'replicateApiKey', elevenlabs: 'elevenlabsApiKey', byteplus: 'byteplusApiKey', apimart: 'apimartApiKey' }

/** The key the voice's engine needs (fal, Replicate, ElevenLabs or BytePlus) */
function requireVoiceKey(voice: { provider: string; providerLabel: string }) {
  if (!readSetting(KEY_BY_PROVIDER[voice.provider] || 'falApiKey')) {
    throw new ToolInputError(`${voice.providerLabel} has no API key in the app: add it in Providers.`)
  }
}

/** Model family of a clone engine: the same model on two providers is one value of the model filter */
const ENGINE_MODEL: Record<string, string> = { 'fal-qwen3': 'Qwen3-TTS', 'replicate-qwen3': 'Qwen3-TTS', 'byteplus-seedtts3': 'Seed TTS 3.0', 'apimart-seedaudio': 'Seed Audio 1.5' }

/** A generated line as the Clone tab shows it: its voice, model and provider */
function describeLine(asset: any) {
  let p: any = {}
  try { p = JSON.parse(asset.parameters || '{}') || {} } catch {}
  const engine = CLONE_ENGINES.find((e) => e.id === p.cloneEngine)
  const provider: string = engine?.provider || asset.provider || p.provider || ''
  const model = provider === 'elevenlabs' ? `ElevenLabs ${p.model || 'TTS'}` : ENGINE_MODEL[p.cloneEngine] || 'Qwen3-TTS'
  return {
    assetId: asset.id,
    text: asset.prompt || '',
    voiceId: p.clonedVoiceId || null,
    voiceName: p.clonedVoiceName || p.voiceName || null,
    provider,
    model,
    language: p.language || null,
    durationSeconds: asset.duration ?? null,
    estimatedUsd: p.estimatedUsd ?? null,
    favorite: !!asset.isFavorite,
    createdAt: asset.createdAt ? new Date(asset.createdAt).toISOString() : null,
  }
}

const execFileAsync = promisify(execFile)

/**
 * The reference clip as mono WAV, cut to [start, end] when given. Going through ffmpeg also takes
 * the audio out of video assets and turns formats the engines reject (webm, flac) into one they take.
 */
async function referenceWav(file: string, start?: number, end?: number): Promise<{ base64: string; seconds: number | null }> {
  const out = path.join(os.tmpdir(), `openfield-clone-ref-${crypto.randomUUID()}.wav`)
  try {
    await execFileAsync(
      getFFmpeg().getBinaryPath(),
      [
        '-y', '-hide_banner', '-loglevel', 'error',
        ...(start && start > 0 ? ['-ss', String(start)] : []),
        ...(end && end > 0 ? ['-to', String(end)] : []),
        '-i', file, '-vn', '-ac', '1', '-ar', '44100', '-c:a', 'pcm_s16le', out,
      ],
      { timeout: 120_000, windowsHide: true },
    )
    const buffer = await fs.readFile(out)
    let seconds: number | null = null
    try { const info = await getFFmpeg().probe(out); seconds = info.duration > 0 ? Math.round(info.duration * 100) / 100 : null } catch {}
    return { base64: buffer.toString('base64'), seconds }
  } catch (err: any) {
    throw new ToolInputError(`Could not read audio from '${file}': ${String(err?.stderr || err?.message || err).slice(0, 300)}`)
  } finally {
    fs.unlink(out).catch(() => {})
  }
}

const describeVoice = (v: ReturnType<typeof listClonedVoices>[number]) => ({
  id: v.id,
  name: v.name,
  engine: v.engine,
  provider: v.providerLabel,
  model: v.engineLabel,
  usdPer1kChars: v.usdPer1kChars,
  audioTags: v.audioTags,
  tagSyntax: clonedVoiceTagSyntax(v.engine),
  language: v.language,
  referenceSeconds: v.referenceSeconds,
  referenceText: v.referenceText,
})

const has = (value: string, filter?: string) => !filter || value.toLowerCase().includes(filter.toLowerCase())

export function getVoiceCloneTools(): McpTool[] {
  return [
    {
      name: 'audio_transcribe',
      title: 'Transcribe an audio or video asset',
      description: "Speech to text for a library audio or video asset with fal Whisper (the user's fal.ai key): full text, timed segments and an .srt version. Use it to read what a clip says, prepare a cloned voice's reference transcript, or make subtitles.",
      inputSchema: {
        type: 'object',
        properties: {
          asset_id: { type: 'string', description: 'Library asset id (audio or video)' },
          language: { type: 'string', enum: [...CLONE_LANGUAGES], description: 'Language spoken; Auto (default) detects it' },
          include_srt: { type: 'boolean', description: 'Also return the .srt text (default false)' },
        },
        required: ['asset_id'],
        additionalProperties: false,
      },
      annotations: { ...READ_ONLY, openWorldHint: true },
      handler: async (args) => {
        requireKey()
        const res = await transcribeFile(assetMediaPath(str(args.asset_id).trim()), { language: optStr(args.language) })
        return {
          text: res.text,
          language: res.language,
          durationSeconds: res.durationSeconds,
          segments: res.segments,
          ...(args.include_srt === true ? { srt: res.srt } : {}),
        }
      },
    },
    {
      name: 'cloned_voice_list',
      title: 'List cloned voices',
      description: 'List the voices the user cloned in Voice Studio (fal.ai Qwen3-TTS 1.7B, Replicate Qwen3-TTS, ElevenLabs Instant Voice Cloning or BytePlus Seed TTS 3.0), each with its engine, price per 1,000 characters and tagSyntax: how that voice takes expression tags in the text (null = it reads none). Use the id as voice_id in cloned_voice_generate. New voices are cloned with cloned_voice_create, or by the user in the app (Voice Studio → Clonar voz).',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: READ_ONLY,
      handler: async () => {
        const voices = listClonedVoices().map(describeVoice)
        return { count: voices.length, voices }
      },
    },
    {
      name: 'cloned_voice_engines',
      title: 'List voice-cloning models',
      description: "List the models that can clone a voice (fal.ai Qwen3-TTS 1.7B, Replicate Qwen3-TTS, ElevenLabs Instant Voice Cloning, BytePlus Seed TTS 3.0, APIMart Seed Audio 1.5) with what cloning and speech cost, the reference length each takes, whether it needs the clip's exact transcript, and whether the user's account can use it right now (available, or the reason it cannot: no key, no balance, plan without cloning). Call it before cloned_voice_create to pick the engine.",
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: { ...READ_ONLY, openWorldHint: true },
      handler: async () => {
        const engines = (await listCloneEngines()).map((e) => ({
          id: e.id,
          model: e.label,
          provider: e.providerLabel,
          available: e.available,
          ...(e.reason ? { reason: e.reason } : {}),
          cloneUsd: e.cloneUsd,
          usdPer1kChars: e.usdPer1kChars,
          price: e.priceLabel,
          needsTranscript: e.needsTranscript,
          minSeconds: e.minSeconds,
          maxSeconds: e.maxSeconds,
          idealLength: e.idealLength,
          audioTags: e.audioTags,
          tagSyntax: clonedVoiceTagSyntax(e.id),
          note: e.note,
        }))
        return { count: engines.length, engines }
      },
    },
    {
      name: 'cloned_voice_create',
      title: 'Clone a voice',
      description: "Clone a voice from a reference clip, like Voice Studio → Clonar voz → Nueva voz: the result is a cloned voice for cloned_voice_generate. The clip is a library audio or video asset (asset_id) or a local file (file_path), optionally cut with start_seconds / end_seconds to a stretch of clean speech by one speaker, without music or noise, of the length the engine takes (cloned_voice_engines: 5–20 s for Qwen3-TTS, max 30 s; 30 s–2 min for ElevenLabs; 10–60 s for Seed TTS; 2–30 s for Seed Audio on APIMart). Engines with needsTranscript need the exact words of the clip: pass reference_text, or leave it out to transcribe the clip automatically (the transcript comes back in the result: check it, a wrong one makes the voice babble). Only clone the user's own voice or one whose speaker gave permission, and say so with rights_confirmed: true; ask the user when that is not clear. Costs on the user's provider account: under $0.01 on fal, nothing on Replicate or APIMart, one voice slot of the plan on ElevenLabs, $2 on BytePlus when the voice speaks its first line.",
      inputSchema: {
        type: 'object',
        properties: {
          name: { type: 'string', description: 'Name of the voice, e.g. the speaker' },
          asset_id: { type: 'string', description: 'Library audio or video asset with the voice (list_assets). Use this or file_path.' },
          file_path: { type: 'string', description: 'Absolute path of a local audio or video file. Use this or asset_id.' },
          start_seconds: { type: 'number', minimum: 0, description: 'Start of the stretch to clone (default: the beginning)' },
          end_seconds: { type: 'number', minimum: 0, description: 'End of the stretch to clone (default: the end of the clip)' },
          engine: { type: 'string', enum: CLONE_ENGINES.map((e) => e.id), description: 'Cloning model (cloned_voice_engines). Default: the first one available on the user\'s accounts.' },
          language: { type: 'string', enum: [...CLONE_LANGUAGES], description: 'Language spoken in the clip (default Spanish). Seed TTS needs the real language, not Auto.' },
          reference_text: { type: 'string', description: 'Exact words said in the stretch to clone. Left out, the clip is transcribed automatically when the engine needs it.' },
          speaker_slot: { type: 'string', description: 'BytePlus Seed TTS only: a voice id bought in its console (S_…) to train, instead of a new $2 pay-as-you-go voice' },
          rights_confirmed: { type: 'boolean', description: "Must be true: the voice is the user's own, or the speaker gave permission to clone it" },
        },
        required: ['name', 'rights_confirmed'],
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        if (args.rights_confirmed !== true) {
          throw new ToolInputError("rights_confirmed must be true: only clone the user's own voice or one whose speaker gave permission. Ask the user if unsure.")
        }
        const name = str(args.name).trim()
        if (!name) throw new ToolInputError('name is empty')
        const assetId = optStr(args.asset_id)?.trim()
        const filePath = optStr(args.file_path)?.trim()
        if (!assetId === !filePath) throw new ToolInputError('Pass exactly one of asset_id or file_path')
        let file: string
        if (assetId) {
          try { file = assetMediaPath(assetId) } catch (err: any) { throw new ToolInputError(err?.message || String(err)) }
        } else {
          if (!path.isAbsolute(filePath!)) throw new ToolInputError('file_path must be an absolute path')
          file = filePath!
        }
        const start = Number(args.start_seconds) || 0
        const end = Number(args.end_seconds) || 0
        if (end && end <= start) throw new ToolInputError('end_seconds must be after start_seconds')

        const engines = await listCloneEngines()
        const engine = args.engine ? engines.find((e) => e.id === args.engine) : engines.find((e) => e.available)
        if (!engine) throw new ToolInputError('No cloning model is available on the user\'s accounts: see cloned_voice_engines for the reasons.')
        if (!engine.available) throw new ToolInputError(`${engine.label} (${engine.providerLabel}) cannot clone now: ${engine.reason}. Pick another engine (cloned_voice_engines).`)
        const language = optStr(args.language) || 'Spanish'
        if (engine.id === 'byteplus-seedtts3' && language === 'Auto') throw new ToolInputError('Seed TTS needs the language spoken in the clip, not Auto')

        const ref = await referenceWav(file, start, end)
        if (ref.seconds && ref.seconds > engine.maxSeconds) {
          throw new ToolInputError(`The reference is ${ref.seconds} s and ${engine.label} takes at most ${engine.maxSeconds} s (best ${engine.idealLength}): cut it with start_seconds / end_seconds.`)
        }
        if (ref.seconds && engine.minSeconds && ref.seconds < engine.minSeconds) {
          throw new ToolInputError(`The reference is ${ref.seconds} s and ${engine.label} needs at least ${engine.minSeconds} s (best ${engine.idealLength}).`)
        }
        const audio = { base64: ref.base64, mime: 'audio/wav', fileName: 'reference.wav' }
        let referenceText = optStr(args.reference_text)?.trim() || ''
        let transcribed = false
        if (!referenceText && engine.needsTranscript) {
          referenceText = (await transcribeReference({ ...audio, language: language === 'Auto' ? undefined : language })).text
          transcribed = true
        }
        const voice = await createClonedVoice({
          ...audio,
          name,
          referenceText,
          language,
          engine: engine.id,
          ...(optStr(args.speaker_slot) ? { speakerSlot: optStr(args.speaker_slot) } : {}),
        })
        // The open Clone tab reloads its voice list on this
        try { notifyAssetsChanged() } catch {}
        return {
          voice: describeVoice(voice),
          transcribedAutomatically: transcribed,
          next: `Speak with it: cloned_voice_generate (voice_id ${voice.id}).${transcribed ? ' The transcript was made automatically: if referenceText is not exactly what the clip says, delete the voice and create it again with reference_text.' : ''}`,
        }
      },
    },
    {
      name: 'cloned_voice_delete',
      title: 'Delete a cloned voice',
      description: "Permanently delete a cloned voice and its stored reference clip. Lines already generated stay in the library. An ElevenLabs voice is also removed from the user's ElevenLabs account, which frees its voice slot; a BytePlus voice stays registered in the BytePlus console. Only when the user explicitly asks.",
      inputSchema: {
        type: 'object',
        properties: { voice_id: { type: 'string', description: 'Cloned voice id (cloned_voice_list)' } },
        required: ['voice_id'],
        additionalProperties: false,
      },
      annotations: { ...DESTRUCTIVE, openWorldHint: true },
      handler: async (args) => {
        const voiceId = str(args.voice_id).trim()
        const voice = listClonedVoices().find((v) => v.id === voiceId)
        if (!voice) throw new ToolInputError(`No cloned voice '${voiceId}'; find one with cloned_voice_list`)
        await deleteClonedVoice(voiceId)
        try { notifyAssetsChanged() } catch {}
        return { deleted: true, id: voiceId, name: voice.name }
      },
    },
    {
      name: 'cloned_voice_generations',
      title: 'List lines generated with cloned voices',
      description: 'List the lines generated with cloned voices in the active workspace, newest first, like the Generaciones list of Voice Studio → Clonar voz. Filter by voice (id from cloned_voice_list), model (e.g. "Qwen3-TTS", "Seed TTS 3.0", "ElevenLabs eleven_v4") or provider (fal, replicate, elevenlabs, byteplus, apimart). Also returns how many lines each voice, model and provider has.',
      inputSchema: {
        type: 'object',
        properties: {
          voice_id: { type: 'string', description: 'Only lines of this cloned voice' },
          model: { type: 'string', description: 'Only lines whose model contains this text, case-insensitive' },
          provider: { type: 'string', enum: ['fal', 'replicate', 'elevenlabs', 'byteplus', 'apimart'] },
          limit: { type: 'number', minimum: 1, maximum: 200, description: 'Default 50' },
        },
        additionalProperties: false,
      },
      annotations: READ_ONLY,
      handler: async (args) => {
        const all = listClonedGenerations().map(describeLine)
        const count = (key: 'voiceName' | 'model' | 'provider') => {
          const out: Record<string, number> = {}
          for (const l of all) { const k = String(l[key] || 'unknown'); out[k] = (out[k] || 0) + 1 }
          return out
        }
        const voiceId = optStr(args.voice_id)
        const provider = optStr(args.provider)
        const lines = all.filter((l) => (!voiceId || l.voiceId === voiceId) && has(l.model, optStr(args.model)) && (!provider || l.provider === provider))
        const limit = Math.min(200, Math.max(1, Number(args.limit) || 50))
        return {
          total: all.length,
          matching: lines.length,
          byVoice: count('voiceName'),
          byModel: count('model'),
          byProvider: count('provider'),
          lines: lines.slice(0, limit),
        }
      },
    },
    {
      name: 'cloned_voice_generate',
      title: 'Generate voice lines (cloned voice)',
      description: "Text-to-speech in one of the user's cloned voices (cloned_voice_list) with the engine it was cloned on (fal.ai or Replicate Qwen3-TTS, ElevenLabs, or BytePlus Seed TTS 3.0), one library audio asset per line (prompt = the line; the Timeline treats them as voices for autoducking). Several lines per call, generated in order; a failing line is reported and the rest still run. Expression tags differ by engine: follow the voice's tagSyntax from cloned_voice_list (ElevenLabs voices read [whispers]-style tags with eleven_v3 / v4 / v4_turbo, Seed TTS 3.0 a closed list of [tags], Seed Audio 1.5 vocal sounds like <a soft sigh>; Qwen3-TTS reads none, so write no tags for it). Costs the voice's usdPer1kChars (about $0.02–0.09 per 1,000 characters) on the user's provider account; a Seed TTS voice also costs $2 once, on its first line: call with estimate_only: true first.",
      inputSchema: {
        type: 'object',
        properties: {
          voice_id: { type: 'string', description: 'Cloned voice id (cloned_voice_list)' },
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
          language: { type: 'string', enum: [...CLONE_LANGUAGES], description: "Defaults to the voice's language" },
          instructions: { type: 'string', description: 'Seed TTS 3.0 (BytePlus) and Seed Audio 1.5 (APIMart) voices only: style for every line, in English, e.g. "Warm and natural" or "Tired, speaking quietly". Ignored by other engines.' },
          model: { type: 'string', description: 'ElevenLabs cloned voices only (engine elevenlabs-ivc): the TTS model id that speaks the lines, e.g. eleven_v4 or eleven_multilingual_v2. Other voices speak with the model they were cloned on, so it is ignored.' },
          estimate_only: { type: 'boolean', description: 'Only return characters and estimated cost; nothing is generated or charged' },
        },
        required: ['voice_id', 'lines'],
        additionalProperties: false,
      },
      annotations: GENERATE,
      handler: async (args) => {
        const voiceId = str(args.voice_id).trim()
        const voice = listClonedVoices().find((v) => v.id === voiceId)
        if (!voice) throw new ToolInputError(`No cloned voice '${voiceId}'; find one with cloned_voice_list`)
        const lines: { text: string; name?: string }[] = args.lines
        if (lines.length > MAX_LINES) throw new ToolInputError(`cloned_voice_generate takes at most ${MAX_LINES} lines per call`)
        lines.forEach((l, i) => { if (!str(l.text).trim()) throw new ToolInputError(`lines[${i}].text is empty`) })
        const language = optStr(args.language) || voice.language

        const characters = lines.reduce((n, l) => n + l.text.trim().length, 0)
        const estimate = { lines: lines.length, characters, estimatedUsd: Math.round((characters / 1000) * voice.usdPer1kChars * 10000) / 10000 }
        const about = { id: voice.id, name: voice.name, engine: voice.engine, provider: voice.providerLabel }
        if (args.estimate_only === true) {
          return { voice: about, language, ...estimate, note: 'Nothing was generated. Call again without estimate_only to run it.' }
        }
        requireVoiceKey(voice)

        const results: any[] = []
        for (const [i, line] of lines.entries()) {
          try {
            const r = await synthesizeClonedSpeech({ voiceId, text: line.text, language, name: optStr(line.name), source: 'mcp', instructions: optStr(args.instructions), model: optStr(args.model) })
            results.push({ index: i, text: line.text, ...r })
          } catch (err: any) {
            results.push({ index: i, text: line.text, error: err?.message || String(err) })
            // Same failure for every line: a bad key or an account without balance
            if (/API key|401|402|403|saldo|plan de ElevenLabs|no está registrada/i.test(String(err?.message))) break
          }
        }
        try { notifyAssetsChanged() } catch {}
        const ok = results.filter((r) => r.assetId)
        return {
          voice: about,
          language,
          generated: ok.length,
          failed: results.length - ok.length + (lines.length - results.length),
          totalSeconds: Math.round(ok.reduce((s, r) => s + (r.durationSeconds ?? 0), 0) * 1000) / 1000,
          estimatedUsd: Math.round(ok.reduce((s, r) => s + r.estimatedUsd, 0) * 10000) / 10000,
          results,
          next: 'Place them with timeline_add_clips (asset_id per line); timeline_autoducking ducks the music under them.',
        }
      },
    },
  ]
}
