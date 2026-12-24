import { Mic, AudioLines } from 'lucide-react'
import { AUDIO_MODELS, cleanModelName, type ProviderId } from './models'

export const MODEL_NAMES: Record<string, string> = {
  // Voice / TTS
  'eleven_v4': 'Eleven v4',
  'eleven_v4_turbo': 'Eleven v4 Turbo',
  'elevenlabs-tts': 'ElevenLabs TTS',
  'elevenlabs/text-to-speech-multilingual-v2': 'ElevenLabs Multilingual v2 (KIE)',
  'elevenlabs/text-to-speech-turbo-2-5': 'ElevenLabs Turbo 2.5 (KIE)',
  'google/gemini-3-1-flash-tts': 'Gemini 3.1 Flash TTS (KIE)',
  'google/gemini-3-8-flash-tts': 'Gemini 3.8 Flash TTS (KIE)',
  // Legacy ids (no longer offered by KIE), kept to label old assets
  'gpt-tts-1': 'GPT TTS',
  'minimax-text-to-speech': 'MiniMax TTS',
  'qwen-3-tts': 'Qwen 3 TTS',
  'elevenlabs-tts-kie': 'ElevenLabs TTS (KIE)',
  'fal-ai/dia-tts': 'Dia TTS',
  'fal-ai/orpheus-tts': 'Orpheus TTS',
  'fal-ai/qwen-audio-3-tts': 'Qwen Audio 3.0 TTS',
  'fal-ai/qwen-3-tts/text-to-speech/1.7b': 'Qwen3 TTS · Voz clonada',
  'qwen/qwen3-tts': 'Qwen3 TTS · Voz clonada (Replicate)',
  'dola-seed-tts-3.0': 'Seed TTS 3.0 · Voz clonada (BytePlus)',
  'fal-ai/kokoro': 'Kokoro TTS',
  'fal-ai/gemini-tts': 'Gemini TTS',
  'fal-ai/xai-tts': 'xAI TTS',
  'xai/tts/v1': 'xAI TTS',
  'fal-ai/gemini-3.1-flash-tts': 'Gemini 3.1 Flash TTS',
  'google/gemini-3.8-flash-tts': 'Gemini 3.8 Flash TTS',
  'fal-ai/elevenlabs/tts': 'ElevenLabs TTS (Fal)',
  'google/gemini-3.1-flash-tts': 'Gemini 3.1 Flash TTS',
  'f5-tts': 'F5-TTS',
  'inworld/inworld-tts': 'Inworld TTS',
  'cjwbw/kokoro': 'Kokoro',
  'lucataco/xtts-v2': 'XTTS v2',
  'bytedance/seed-audio-1-5-text-to-audio': 'Seed Audio 1.5 (KIE)',
  'bytedance/seed-audio-1-5-video-to-audio': 'Seed Audio 1.5 · Video a audio (KIE)',
  'bytedance/seed-audio-1-5-video-dubbing': 'Seed Audio 1.5 · Doblaje (KIE)',
  'bytedance/seed-audio-1-5-audio-separation': 'Seed Audio 1.5 · Separación (KIE)',
  'bytedance/seed-audio-1.5/text-to-audio': 'Seed Audio 1.5 (Fal)',
  'bytedance/seed-audio-1.5/video-dubbing': 'Seed Audio 1.5 · Video a audio (Fal)',
  'bytedance/seed-audio-1.5/video-translation': 'Seed Audio 1.5 · Doblaje (Fal)',
  'bytedance/seed-audio-1.5/stem-separation': 'Seed Audio 1.5 · Separación (Fal)',
  'apimart/seed-audio-1.5': 'Seed Audio 1.5 (APIMart)',
  'seed-audio-1.5': 'Seed Audio 1.5 (APIMart)',
  'dola-seed-audio-1-5-261128': 'Seed Audio 1.5 (BytePlus)',
  'machgen/Eleven-v3': 'Eleven-v3',
  'machgen/Eleven-SFX-v2': 'Eleven-SFX-v2',
  'machgen/kokoro-82m': 'Kokoro-82M',
  'machgen/fish-speech': 'Fish-Speech',
  'kokoro-82m': 'Kokoro-82M',
  'fish-speech': 'Fish-Speech',

  // Music
  'machgen/Eleven-Music-v2': 'Eleven-Music-v2',
  'elevenlabs:music': 'ElevenLabs Music',
  'elevenlabs-music': 'ElevenLabs Music',
  'elevenlabs-music-v2-5': 'ElevenLabs Music v2.5',
  'elevenlabs:sfx': 'ElevenLabs SFX',
  'mirelo-ai/sfx2.1/text-to-audio': 'Mirelo SFX 2.1',
  'mirelo-ai/sfx2.1/text-to-audio/mono': 'Mirelo SFX 2.1 Mono',
  'mirelo-ai/sfx2.1/video-to-audio': 'Mirelo SFX 2.1 · Video a audio',
  'mirelo-ai/sfx2.1/video-to-audio/mono': 'Mirelo SFX 2.1 Mono · Video a audio',
  'suno/V6': 'Suno V6',
  'suno/V6_MINI': 'Suno V6 Mini',
  'suno/V6_WILD': 'Suno V6 Wild',
  'suno-v4': 'Suno v4 / v4.5',
  'suno-v3-5': 'Suno v3.5',
  'fal-ai/minimax/music-3': 'MiniMax Music 3',
  'fal-ai/minimax-music': 'MiniMax Music 2.0',
  'fal-ai/cassette-ai': 'CassetteAI',
  'fal-ai/sonilo': 'Sonilo V1.1',
  'cassetteai/music-generator': 'CassetteAI',
  'sonilo/v1.1/text-to-music': 'Sonilo V1.1',
  'google/lyria-3.5': 'Lyria 3.5',
  'fal-ai/stable-audio-open': 'Stable Audio Open',
  'fal-ai/elevenlabs/music': 'ElevenLabs Music (Fal)',
  'google/lyria-3': 'Lyria 3',
  'stability-ai/stable-audio-2.5': 'Stable Audio 2.5',
  'stability-ai/stable-audio-open-1.0': 'Stable Audio Open 1.0',
  'meta/musicgen': 'MusicGen',
  'machgen/stable-audio': 'Stable Audio Open',
  'stable-audio': 'Stable Audio Open',
  'openaudio-text-to-music': 'OpenAudio Music',
  'mucat-text-to-music': 'MuCat Music',
}

export const KIND_ICON: Record<string, typeof Mic> = {
  voice: Mic,
  music: AudioLines,
}

export function getAudioKind(asset: any): 'voice' | 'music' | null {
  const model = asset.modelUsed || ''

  // 1. Explicit parameter check
  try {
    const p = typeof asset.parameters === 'string' ? JSON.parse(asset.parameters || '{}') : (asset.parameters || {})
    if (p.kind === 'voice') return 'voice'
    if (p.kind === 'music') return 'music'
  } catch {}

  // 2. Lookup in catalog
  const found = AUDIO_MODELS.find(
    (m) =>
      m.t2aId === model ||
      m.name === model ||
      m.modelId === model ||
      (m.t2aId && model.endsWith(m.t2aId))
  )
  if (found?.kind) return found.kind

  // 3. Prefix & heuristic matching
  if (
    model.startsWith('piper:') ||
    model.startsWith('kokoro:') ||
    model.includes('tts') ||
    model.includes('speech') ||
    model.includes('inworld') ||
    model.includes('xtts') ||
    (model.startsWith('elevenlabs:') && model !== 'elevenlabs:sfx' && model !== 'elevenlabs:music')
  ) {
    return 'voice'
  }

  if (
    model.includes('music') ||
    model.includes('suno') ||
    model.includes('audio-open') ||
    model.includes('stable-audio') ||
    model.includes('cassette') ||
    model.includes('sonilo') ||
    model.includes('lyria') ||
    model.startsWith('mirelo-ai/') ||
    model === 'elevenlabs:sfx'
  ) {
    return 'music'
  }

  return null
}

export function getAudioProvider(asset: any): ProviderId | null {
  if (!asset) return null
  const model = asset.modelUsed || ''

  // 0. Persisted on the asset at generation time
  if (asset.provider) return asset.provider as ProviderId

  // 1. Explicit parameter check
  try {
    const p = typeof asset.parameters === 'string' ? JSON.parse(asset.parameters || '{}') : (asset.parameters || {})
    if (p.provider) return p.provider as ProviderId
    if (p.engine === 'elevenlabs' || (typeof p.engine === 'string' && p.engine.startsWith('elevenlabs'))) return 'elevenlabs'
    if (p.engine === 'local') return 'local'
  } catch {}

  // 2. Catalog check
  const found = AUDIO_MODELS.find(
    (m) =>
      m.t2aId === model ||
      m.name === model ||
      m.modelId === model ||
      (m.t2aId && model.endsWith(m.t2aId))
  )
  if (found?.provider) return found.provider

  // 3. Heuristic matching
  if (model.startsWith('piper:') || model.startsWith('kokoro:')) return 'local'
  if (model.startsWith('elevenlabs:') || model.startsWith('elevenlabs-')) return 'elevenlabs'
  if (model.startsWith('fal-ai/') || model.startsWith('mirelo-ai/')) return 'fal'
  if (model.startsWith('machgen/')) return 'machgen'
  if (
    model.startsWith('google/') ||
    model.startsWith('stability-ai/') ||
    model.startsWith('meta/') ||
    model.startsWith('cjwbw/') ||
    model.startsWith('inworld/') ||
    model.startsWith('lucataco/')
  ) {
    return 'replicate'
  }
  if (model.startsWith('suno-') || model.startsWith('suno/') || model.startsWith('gpt-tts') || model.startsWith('minimax-') || model.startsWith('qwen-')) {
    return 'kie'
  }

  return null
}

export function formatAudioModelLabel(model: string | undefined): string {
  if (!model) return '—'
  if (model.startsWith('piper:')) return `Piper · ${model.slice(6)}`
  if (model.startsWith('kokoro:')) return `Kokoro · ${model.slice(7)}`
  if (model.startsWith('elevenlabs:vc:')) return `ElevenLabs VC · ${model.slice(13)}`
  if (model.startsWith('elevenlabs:') && model !== 'elevenlabs:music' && model !== 'elevenlabs:sfx') {
    return `ElevenLabs · ${model.slice(11)}`
  }
  return cleanModelName(MODEL_NAMES[model] || model)
}
