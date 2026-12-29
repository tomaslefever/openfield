/**
 * Inline expression tags of the voice engines the MCP tools drive, in the words given to agents.
 * Each engine has its own syntax (docs read 2026-12-29; Seed TTS 3.0 on 2026-11-29). The Voice
 * Studio picker lists the same tags, and the engines that are app-only, in
 * src/renderer/src/components/voice/voice-tags.ts: change both.
 */

/** ElevenLabs models that read [audio tags]; the others speak the brackets or drop them */
export const ELEVEN_TAG_MODELS = ['eleven_v3', 'eleven_v4', 'eleven_v4_turbo']

export const ELEVEN_TAG_SYNTAX =
  `English audio tags in square brackets, only with ${ELEVEN_TAG_MODELS.join(', ')}: free-form, before or after the words they affect — delivery ([whispers], [excited], [sarcastic], [under his breath]), sounds ([laughs], [sighs], [gulps]), effects ([applause]), accent ([strong French accent]), or a phrase ([low, gravelly voice]). These models do not read SSML <break>: pause with an ellipsis or [pauses]. Lower stability gives a more expressive read.`

export const SEED_TTS_TAG_SYNTAX =
  'English audio tags in square brackets from a closed list: emotion or delivery before the words ([whispering], [excited], [sarcastic], [slow]), sounds where they happen ([laughs], [sighs], [clears throat]). Tags count as characters. `instructions` sets the overall style.'

/** Seed Audio 1.5 behind a cloned voice: the app wraps the line in quotes, so only in-line sounds fit */
export const SEED_AUDIO_LINE_TAG_SYNTAX =
  'No [laughs]-style tags. Vocal sounds go in English inside angle brackets where they happen (<a soft sigh>, <a soft chuckle>, <a gasp of surprise>, <a deep breath>); emotion and pace go in `instructions`.'

/** Seed Audio 1.5 with the whole prompt in the caller's hands (seed_audio_generate) */
export const SEED_AUDIO_MARKUP =
  'Prompt markup (not [laughs]-style tags): spoken words in quotes; emotion in parentheses after the speaker — Narrator (weary, almost whispering): "…"; vocal sounds in angle brackets where they happen (<a soft sigh>, <a soft chuckle>, <a gasp of surprise>); optional labels [Speakers], [Timeline], [Background], [Music], [Sound Effect], [Pause], [Ending]; [0.5s:6s] before a line times it. Say that only the quoted lines are read. A test on APIMart performed the markup instead of reading it aloud.'

/** How a cloned voice takes expression tags, or null when its engine documents none */
export function clonedVoiceTagSyntax(engine: string): string | null {
  if (engine === 'elevenlabs-ivc') return ELEVEN_TAG_SYNTAX
  if (engine === 'byteplus-seedtts3') return SEED_TTS_TAG_SYNTAX
  if (engine === 'apimart-seedaudio') return SEED_AUDIO_LINE_TAG_SYNTAX
  return null
}
