// Создать тетрадь из архива, скачанного кнопкой «Экспорт»
const MAX_SIZE = 300 * 1024 * 1024

export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const part = ((await readMultipartFormData(event)) ?? []).find((p) => p.filename)
  if (!part) throw httpError(400, 'Выберите файл тетради')
  if (part.data.length > MAX_SIZE) throw httpError(413, 'Файл тетради больше 300 МБ')
  return { id: importWorkbook(part.data) }
})
