// Дублирование блоков в другую тетрадь: блоки дописываются в конец тетради :id с новыми id.
// Файлы не копируются — блоки обеих тетрадей ссылаются на одни и те же загруженные файлы.
import { randomUUID } from 'node:crypto'
import { relocateBlocks } from '#shared/blocks/exchange'

export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const body = bodyObject<{ blocks: unknown }>(await readBody(event))
  const added = relocateBlocks(cleanBlocks(body.blocks), randomUUID, new Map())
  if (!added.length) throw httpError(400, 'Нет блоков для копирования')
  // Тетрадь читается после тела запроса, иначе дописанные блоки затёрли бы сохранённое за это время
  const row = getWorkbook(getRouterParam(event, 'id')!)
  if (saveWorkbookBlocks(row, [...getBlocks(row), ...added])) broadcastWorkbook(row.id)
  return { title: row.title, added: added.length }
})
