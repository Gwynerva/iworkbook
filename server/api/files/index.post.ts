const MAX_SIZE = 50 * 1024 * 1024

export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const maxSide = getQuery(event).kind === 'icon' ? ICON_SIDE : MAX_SIDE
  const parts = ((await readMultipartFormData(event)) ?? []).filter((part) => part.filename)
  const oversized = parts.find((part) => part.data.length > MAX_SIZE)
  if (oversized) throw httpError(413, `Файл «${oversized.filename}» больше 50 МБ`)
  // Сначала все части обрабатываются (картинка перекодируется до записи: на диск попадает только сжатая версия),
  // потом записываются разом: при ошибке не остаётся ни части файлов, ни файлов без записи в базе
  const files: Awaited<ReturnType<typeof processImage>>[] = []
  for (const part of parts) files.push(await processImage(part.data, part.type || 'application/octet-stream', part.filename!, maxSide))
  return storingFiles((storeFile) => files.map((file) => {
    const id = storeFile(file.data, file.name, file.mime)
    return { id, name: file.name, mime: file.mime, size: file.data.length, url: `/files/${id}` }
  }))
})
