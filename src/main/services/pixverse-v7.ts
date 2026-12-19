/**
 * PixVerse V7 (fal, KIE, APIMart, Replicate) cites each reference as "@name " — the @, the
 * reference's name and a space. Openfield names them image1 / video1 / audio1 in the order they
 * are attached, the same tags the composer writes. This normalizes @image_1 / @Image 1 to
 * @image1 and makes sure each tag is followed by a space (also at the end of the prompt).
 */
export function pixverseV7Prompt(prompt: unknown): string {
  return String(prompt || '')
    .replace(/@element:/gi, '')
    .replace(/@(image|video|audio)[_ ]?(\d+)\b ?/gi, (_m, kind: string, n: string) => `@${kind.toLowerCase()}${n} `)
    .replace(/^\s+/, '')
}
