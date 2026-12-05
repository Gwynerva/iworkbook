import { createReadStream } from 'node:fs'

// Файлы доступны и ученикам (картинки в тетрадях), поэтому без проверки входа:
// идентификаторы случайные и не угадываются.
const INLINE = /^(?:image\/(?:png|jpeg|gif|webp|avif)|application\/pdf|video\/(?:mp4|webm)|audio\/(?:mpeg|mp4|ogg|wav|webm))(?:\s*;[^\r\n]*)?$/i

export default defineEventHandler((event) => {
  const file = fileRecord(getRouterParam(event, 'id'))
  if (!file) throw httpError(404, 'Файл не найден')
  const inline = INLINE.test(file.mime)
  setResponseHeaders(event, {
    'Content-Type': inline ? file.mime : 'application/octet-stream',
    'Content-Length': String(file.size),
    'Content-Disposition': `${inline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    'Cache-Control': 'private, no-store',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': 'sandbox',
  })
  return sendStream(event, createReadStream(filePath(file.id)))
})
