import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { ICONS } from '../../app/utils/icons.generated'

// Favicon: иконка сайта (хранится в AVIF), перегнанная в PNG 64×64, — его понимают все браузеры.
// Без иконки (или если её файл пропал либо не читается) отдаётся значок Material «auto_stories» в цветах темы.
const FALLBACK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#4f46e5"/><g transform="translate(4 4) scale(.6667)" color="#fff" fill="#fff">${ICONS.site}</g></svg>`

let cache: { id: string; png: Buffer } | undefined

async function render(id: string): Promise<Buffer> {
  if (id) {
    try { return await sharp(await readFile(filePath(id))).resize(64, 64, { fit: 'cover' }).png().toBuffer() }
    catch (error) { console.error('[favicon]', error) }
  }
  return sharp(Buffer.from(FALLBACK)).resize(64, 64).png().toBuffer()
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-cache')
  const icon = siteIconId()
  const id = icon && iconUrl(icon) ? icon : ''
  if (cache?.id !== id) cache = { id, png: await render(id) }
  setResponseHeader(event, 'Content-Type', 'image/png')
  return cache.png
})
