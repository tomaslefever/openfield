import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import crypto from 'crypto'
import { runFfmpeg } from './asset-file'

/** True for JPEG (FF D8 FF) or PNG (89 'PNG') bytes */
export function isJpegOrPng(buf: Buffer): boolean {
  return (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) ||
    (buf.length > 8 && buf.readUInt32BE(0) === 0x89504e47)
}

/**
 * Image bytes as JPEG or PNG, for providers that take only those (Kling 4.0: jpg/jpeg/png).
 * Anything else (WebP, AVIF, GIF, BMP, TIFF…) is converted to PNG with the bundled ffmpeg, which
 * keeps transparency. Throws a readable error when ffmpeg cannot decode it (e.g. iPhone HEIC).
 */
export async function toJpegOrPng(buf: Buffer, label = 'La imagen'): Promise<{ buffer: Buffer; mime: 'image/jpeg' | 'image/png' }> {
  if (isJpegOrPng(buf)) return { buffer: buf, mime: buf[0] === 0xff ? 'image/jpeg' : 'image/png' }
  const dir = path.join(os.tmpdir(), 'openfield-upload')
  await fs.mkdir(dir, { recursive: true })
  const id = crypto.randomUUID()
  const src = path.join(dir, `${id}.src`)
  const dest = path.join(dir, `${id}.png`)
  try {
    await fs.writeFile(src, buf)
    await runFfmpeg(['-v', 'error', '-i', src, '-frames:v', '1', '-y', dest])
    return { buffer: await fs.readFile(dest), mime: 'image/png' }
  } catch {
    throw new Error(`${label} no es JPG ni PNG y no se pudo convertir (¿HEIC?). Expórtala como JPG o PNG.`)
  } finally {
    await fs.unlink(src).catch(() => {})
    await fs.unlink(dest).catch(() => {})
  }
}
