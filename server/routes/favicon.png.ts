import { readFile } from 'node:fs/promises'
import sharp from 'sharp'
import { ICONS } from '../../app/utils/icons.generated'

// Favicon: иконка сайта (хранится в AVIF), перегнанная в PNG 64×64, — его понимают все браузеры.
// Без иконки (или если её файл пропал либо не читается) отдаётся значок Material «auto_stories» в цветах темы.
const FALLBACK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#4f46e5"/><g transform="translate(4 4) scale(.6667)" color="#fff" fill="#fff">${ICONS.site}</g></svg>`

const cache = new Map<string, Buffer>()

async function render(id: string) {
  const saved = cache.get(id)
  if (saved) return saved
  try {
    const image = id ? await readFile(filePath(id)) : Buffer.from(FALLBACK)
    const png = await sharp(image).resize(64, 64, { fit: 'cover' }).png().toBuffer()
    if (cache.size >= 32) cache.delete(cache.keys().next().value!)
    cache.set(id, png)
    return png
  } catch (error) {
    if (!id) throw error
    console.error('[favicon]', error)
  }
}

export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-cache')
  setResponseHeader(event, 'Content-Type', 'image/png')
  const requested = getQuery(event).icon
  if (typeof requested === 'string' && useDb().prepare('SELECT 1 FROM workbooks WHERE icon_file_id = ? LIMIT 1').get(requested) && isImageFile(requested)) {
    const png = await render(requested)
    if (png) return png
  }
  const site = siteIconId()
  return (site && isImageFile(site) ? await render(site) : undefined) ?? await render('')
})
