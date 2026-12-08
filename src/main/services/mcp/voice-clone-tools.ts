import { notifyAssetsChanged } from '../../ipc/assets'
import { CLONE_LANGUAGES, hasFalKey, listClonedVoices, synthesizeClonedSpeech } from '../voice-clone-service'
import { transcribeFile } from '../transcription-service'
import { assetMediaPath } from '../../ipc/transcription'
import { readSetting } from '../../ipc/helpers'
import { type McpTool, ToolInputError, READ_ONLY, GENERATE, str, optStr } from './types'

/*
 * Lines in the user's cloned voices (Voice Studio → Clonar voz: fal Qwen3-TTS 1.7B, Replicate
 * Qwen3-TTS, ElevenLabs Instant Voice Cloning or BytePlus Seed TTS 3.0) for agents. Cloning itself
 * stays in the app: the user picks the reference and confirms who it belongs to.
 */

const MAX_LINES = 40

function requireKey() {
  if (!hasFalKey()) throw new ToolInputError('fal.ai has no API key in the app: add it in Providers.')
}

const KEY_BY_PROVIDER: Record<string, string> = { fal: 'falApiKey', replicate: 'replicateApiKey', elevenlabs: 'elevenlabsApiKey', byteplus: 'byteplusApiKey' }

/** The key the voice's engine needs (fal, Replicate, ElevenLabs or BytePlus) */
function requireVoiceKey(voice: { provider: string; providerLabel: string }) {
  if (!readSetting(KEY_BY_PROVIDER[voice.provider] || 'falApiKey')) {
    throw new ToolInputError(`${voice.providerLabel} has no API key in the app: add it in Providers.`)
  }
}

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
      description: 'List the voices the user cloned in Voice Studio (fal.ai Qwen3-TTS 1.7B, Replicate Qwen3-TTS, ElevenLabs Instant Voice Cloning or BytePlus Seed TTS 3.0), each with its engine, price per 1,000 characters and whether it reads audio tags. Use the id as voice_id in cloned_voice_generate. New voices are cloned by the user in the app (Voice Studio → Clonar voz).',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      annotations: READ_ONLY,
      handler: async () => {
        const voices = listClonedVoices().map((v) => ({
          id: v.id,
          name: v.name,
          engine: v.engine,
          provider: v.providerLabel,
          model: v.engineLabel,
          usdPer1kChars: v.usdPer1kChars,
          audioTags: v.audioTags,
          language: v.language,
          referenceSeconds: v.referenceSeconds,
          referenceText: v.referenceText,
        }))
        return { count: voices.length, voices }
      },
    },
    {
      name: 'cloned_voice_generate',
      title: 'Generate voice lines (cloned voice)',
      description: "Text-to-speech in one of the user's cloned voices (cloned_voice_list) with the engine it was cloned on (fal.ai or Replicate Qwen3-TTS, ElevenLabs, or BytePlus Seed TTS 3.0), one library audio asset per line (prompt = the line; the Timeline treats them as voices for autoducking). Several lines per call, generated in order; a failing line is reported and the rest still run. Voices with audioTags: true (Seed TTS 3.0) read English audio tags in square brackets inside the text — emotion or delivery before the words ([whispering], [excited], [sarcastic], [slow]), sounds where they happen ([laughs], [sighs], [clears throat]) — and take `instructions` for the overall style; tags count as characters. Costs the voice's usdPer1kChars (about $0.02–0.09 per 1,000 characters) on the user's provider account; a Seed TTS voice also costs $2 once, on its first line: call with estimate_only: true first.",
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
          instructions: { type: 'string', description: 'Seed TTS 3.0 voices only (audioTags: true): style for every line, in English, e.g. "Warm and natural" or "Tired, speaking quietly". Ignored by other engines.' },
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
            const r = await synthesizeClonedSpeech({ voiceId, text: line.text, language, name: optStr(line.name), source: 'mcp', instructions: optStr(args.instructions) })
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
