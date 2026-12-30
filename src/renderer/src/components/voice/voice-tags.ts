/**
 * Inline tags each voice model reads in its text: emotions, delivery, non-verbal sounds, pauses.
 * Every model has its own syntax, so the picker offers only what that model's own docs list
 * (read 2026-12-29 unless noted). Tags are English and are written into the text as they are.
 *
 *   elevenlabs    Eleven v3 / v4 / v4 Turbo: [tag], free-form, before or after the words
 *                 (elevenlabs.io/docs/best-practices/prompting). No SSML <break> on v3 / v4.
 *   seedtts3      Seed TTS 3.0 on BytePlus: [tag], a closed list of 82 (docs read 2026-11-29).
 *   seedaudio     Seed Audio 1.5: the delivery tag in [square brackets] right before the quoted
 *                 words and no speaker name (the user's rule, 2026-12-29, not run live; the
 *                 Volcengine prompt guide, kie.ai and APIMart show the emotion in parentheses after
 *                 a speaker name, and that form was the one tested). Vocal sounds in <angle
 *                 brackets>; [labels] and [start:end] timing only in whole-scene prompts.
 *   seedaudio-line  The same model behind a cloned voice (APIMart): the app wraps the text in
 *                 quotes, so only the in-line vocal sounds apply; delivery goes in "Estilo".
 *   orpheus       Orpheus TTS on fal: eight <tags>.
 *   xai           xAI TTS on fal: [inline] tags and <wrapping>tags</wrapping>; the page gives examples only.
 *   gemini        Gemini 3.8 Flash TTS on KIE: 40 <tags>.
 *   gemini-basic  Gemini 3.8 Flash TTS on fal: its page names only <laugh> and <sigh>.
 *
 * Not offered because their pages list no tags or could not be read: Qwen Audio 3.0, Dia, Inworld,
 * ElevenLabs on fal, Eleven v3 Flash, Multilingual v3, Gemini 3.1 and the rest of the catalog.
 * The MCP tools describe the same syntaxes in src/main/services/voice-tags.ts: change both.
 */

/** A tag dropped at the cursor, or a pair that wraps the selected words */
export type VoiceTag = string | { open: string; close: string }

export interface VoiceTagGroup {
  group: string
  tags: VoiceTag[]
}

export interface VoiceTagDialect {
  id: 'elevenlabs' | 'seedtts3' | 'seedaudio' | 'seedaudio-line' | 'orpheus' | 'xai' | 'gemini' | 'gemini-basic'
  groups: VoiceTagGroup[]
  /** How to use them, shown under the picker */
  hint: string
  /** A line that uses them, for the text field's placeholder */
  example: string
}

const SEED_AUDIO_SOUNDS: VoiceTag[] = [
  '<a soft chuckle>', '<an involuntary laugh>', '<hearty laughter>', '<a soft sigh>', '<a gasp of surprise>',
  '<sobbing>', '<a soft inhale>', '<a slow exhale>', '<a deep breath>', '<rapid panting>', '<soft throat clearing>',
]

const DIALECTS: Record<VoiceTagDialect['id'], VoiceTagDialect> = {
  elevenlabs: {
    id: 'elevenlabs',
    groups: [
      { group: 'Emoción', tags: ['[excited]', '[curious]', '[sarcastic]', '[mischievously]', '[happy]', '[annoyed]', '[crying]'] },
      { group: 'Forma de hablar', tags: ['[whispers]', '[under his breath]', '[measured]', '[pauses]', '[sings]', '[strong X accent]'] },
      { group: 'Sonidos', tags: ['[laughs]', '[giggles]', '[soft chuckle]', '[sighs]', '[exhales]', '[gulps]', '[snorts]'] },
      { group: 'Efectos', tags: ['[applause]', '[clapping]', '[gunshot]', '[explosion]'] },
    ],
    hint: 'Van en inglés, antes o después de las palabras que afectan. Son libres: también sirve una frase como [low, gravelly voice]. En [strong X accent] cambia X por el acento. Estos modelos no leen <break>: para pausar usa puntos suspensivos o [pauses]. Con estabilidad baja la interpretación es más expresiva.',
    example: '[whispers] No le digas a nadie… [laughs] Ya lo sabe todo el mundo.',
  },
  seedtts3: {
    id: 'seedtts3',
    groups: [
      { group: 'Emoción', tags: ['[happy]', '[excited]', '[sad]', '[angry]', '[nervous]', '[sarcastic]', '[crying]'] },
      { group: 'Forma de hablar', tags: ['[whispering]', '[shouting]', '[slow]', '[fast]', '[tired]', '[low pitch]', '[stammering]'] },
      { group: 'Sonidos', tags: ['[laughs]', '[sighs]', '[gasps]', '[clears throat]', '[coughs]', '[inhales deeply]'] },
    ],
    hint: 'Emoción y forma de hablar van antes de las palabras; los sonidos, donde ocurren. Van en inglés y cuentan como caracteres.',
    example: '[whispering] No le digas a nadie. [laughs]',
  },
  seedaudio: {
    id: 'seedaudio',
    groups: [
      { group: 'Intención, antes de las comillas', tags: ['[gentle]', '[steady]', '[tense]', '[weary]', '[mocking]', '[breathless]', '[surprised, hesitant]'] },
      { group: 'Sonidos de la voz', tags: SEED_AUDIO_SOUNDS },
      { group: 'Partes del prompt', tags: ['[Speakers]', '[Timeline]', '[Background]', '[Music]', '[Sound Effect]', '[Pause]', '[Ending]'] },
      { group: 'Tiempo de una línea', tags: ['[0.5s:6s]'] },
    ],
    hint: 'Lo que se dice va entre comillas. La intención va entre corchetes justo antes de las comillas, sin nombre de personaje; los sonidos de la voz, entre < > donde ocurren. Los rótulos y [0.5s:6s] solo sirven en un prompt que arma una escena completa. Van en inglés.',
    example: '[weary] "Llevamos tres días caminando. <a soft sigh> Y todavía no vemos el mar."',
  },
  'seedaudio-line': {
    id: 'seedaudio-line',
    groups: [{ group: 'Sonidos de la voz', tags: SEED_AUDIO_SOUNDS }],
    hint: 'Van en inglés, entre < >, donde ocurre el sonido. La emoción y el ritmo de la línea se escriben en «Estilo».',
    example: 'Llevamos tres días caminando. <a soft sigh> Y todavía no vemos el mar.',
  },
  orpheus: {
    id: 'orpheus',
    groups: [{ group: 'Sonidos', tags: ['<laugh>', '<chuckle>', '<sigh>', '<gasp>', '<cough>', '<sniffle>', '<groan>', '<yawn>'] }],
    hint: 'Orpheus solo lee estas ocho etiquetas. Van donde ocurre el sonido.',
    example: 'I found it in the backyard! <gasp> Check it out!',
  },
  xai: {
    id: 'xai',
    groups: [
      { group: 'Sonidos y pausas', tags: ['[laugh]', '[sigh]', '[pause]'] },
      { group: 'Envuelven las palabras', tags: [{ open: '<whisper>', close: '</whisper>' }, { open: '<slow>', close: '</slow>' }] },
    ],
    hint: 'Las de corchetes van donde ocurren. Las otras envuelven un tramo: selecciona las palabras y elige la etiqueta. La documentación da estos ejemplos, no la lista completa.',
    example: 'No le digas a nadie. <whisper>Es un secreto.</whisper> [laugh]',
  },
  gemini: {
    id: 'gemini',
    groups: [
      { group: 'Risa', tags: ['<laugh>', '<laughter>', '<chuckle>', '<giggle>', '<snicker>', '<cackle>'] },
      { group: 'Respiración y pausas', tags: ['<short pause>', '<long pause>', '<breath>', '<heavy breath>', '<sigh>', '<exhales>', '<gasp>', '<pant>', '<phew>', '<yawn>'] },
      { group: 'Forma de hablar', tags: ['<whispering>', '<shout>', '<cheer>', '<scream>', '<shriek>'] },
      { group: 'Llanto y queja', tags: ['<cry>', '<sob>', '<whimper>', '<groan>', '<moan>', '<grunt>', '<growl>', '<argh>'] },
      { group: 'Otros sonidos', tags: ['<cough>', '<sneeze>', '<throat-clearing>', '<snort>', '<hiss>', '<tsk>', '<pff>'] },
    ],
    hint: 'Van en inglés, entre < >, donde ocurre el sonido.',
    example: 'Hola. <laugh> Eso sí que funciona. <short pause> Sigamos.',
  },
  'gemini-basic': {
    id: 'gemini-basic',
    groups: [{ group: 'Sonidos', tags: ['<laugh>', '<sigh>'] }],
    hint: 'La página de fal solo nombra estas dos. Van donde ocurre el sonido.',
    example: 'Hola. <laugh> Eso sí que funciona.',
  },
}

/** Clone engine ids (main: voice-clone-service CLONE_ENGINES) */
const SEED_TTS_ENGINE = 'byteplus-seedtts3'
const SEED_AUDIO_CLONE_ENGINE = 'apimart-seedaudio'

/**
 * The tags a voice reads, or null when its model documents none. `engine` is a cloned voice's
 * engine; `model` is the TTS model id that will speak (for ElevenLabs voices, the chosen model).
 */
export function voiceTagDialect({ engine, model }: { engine?: string; model?: string }): VoiceTagDialect | null {
  if (engine === SEED_TTS_ENGINE) return DIALECTS.seedtts3
  if (engine === SEED_AUDIO_CLONE_ENGINE) return DIALECTS['seedaudio-line']
  const id = (model || '').trim()
  if (/^eleven_(v3|v4|v4_turbo)$/.test(id) || /(^|\/)eleven-v3$/i.test(id)) return DIALECTS.elevenlabs
  if (/seed-audio/.test(id)) return DIALECTS.seedaudio
  if (id === 'fal-ai/orpheus-tts') return DIALECTS.orpheus
  if (id === 'xai/tts/v1') return DIALECTS.xai
  if (id === 'google/gemini-3-8-flash-tts') return DIALECTS.gemini
  if (id === 'google/gemini-3.8-flash-tts') return DIALECTS['gemini-basic']
  return null
}

/** What a tag's button shows */
export function voiceTagLabel(tag: VoiceTag): string {
  return typeof tag === 'string' ? tag : `${tag.open}…${tag.close}`
}

/**
 * Puts a tag at the cursor (over the selection, if any) or wraps the selection with a pair.
 * Returns the new text and where the cursor goes.
 */
export function insertVoiceTag(text: string, start: number, end: number, tag: VoiceTag): { text: string; cursor: number } {
  const before = text.slice(0, start)
  const after = text.slice(end)
  if (typeof tag !== 'string') {
    const selected = text.slice(start, end)
    const insert = `${tag.open}${selected}${tag.close}`
    // With nothing selected the cursor stays inside the pair, ready to type
    return { text: before + insert + after, cursor: before.length + (selected ? insert.length : tag.open.length) }
  }
  const insert = `${before && !/\s$/.test(before) ? ' ' : ''}${tag}${after && !/^\s/.test(after) ? ' ' : ''}`
  return { text: before + insert + after, cursor: before.length + insert.length }
}
