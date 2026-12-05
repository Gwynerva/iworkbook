import sharp from 'sharp'
import { httpError } from './errors'

// Все загружаемые картинки перекодируются на сервере в AVIF низкого качества.
// Оригинал живёт только в памяти запроса и на диск не попадает.
// GIF (может быть анимацией) и SVG сохраняются как есть.

const IMAGE_QUALITY = 40
export const MAX_SIDE = 1920
export const ICON_SIDE = 256

const CONVERTIBLE = /^image\/(jpeg|pjpeg|png|webp|avif|bmp|x-ms-bmp|tiff|heic|heif)$/i
const CONVERTIBLE_EXT = /\.(jpe?g|png|webp|avif|bmp|tiff?|heic|heif)$/i

interface ProcessedFile { data: Buffer; mime: string; name: string }

function isConvertibleImage(mime: string, name: string): boolean {
  return CONVERTIBLE.test(mime) || (mime === 'application/octet-stream' && CONVERTIBLE_EXT.test(name))
}

export async function processImage(data: Buffer, mime: string, name: string, maxSide = MAX_SIDE): Promise<ProcessedFile> {
  if (!isConvertibleImage(mime, name)) return { data, mime, name }
  try {
    const out = await sharp(data, { failOn: 'none', limitInputPixels: 100_000_000 })
      .rotate()
      .resize({ width: maxSide, height: maxSide, fit: 'inside', withoutEnlargement: true })
      .avif({ quality: IMAGE_QUALITY, effort: 4 })
      .toBuffer()
    return { data: out, mime: 'image/avif', name: `${name.replace(/\.[^.]+$/, '') || 'image'}.avif` }
  } catch {
    throw httpError(400, `Не удалось обработать изображение «${name}»`)
  }
}
