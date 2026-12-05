// Сохранение мастер-тетради: название, иконка и блоки. Блоки сохраняются целиком и сразу доходят до учеников
// (см. saveWorkbookBlocks). version — номер версии, с которой начинали правку: если тетрадь за это время
// сохранили из другой вкладки, ответ 409 и ничего не меняется.
export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const body = bodyObject<{ title: unknown; blocks: unknown; version: unknown; iconFileId: unknown }>(await readBody(event))
  // Тетрадь читается после тела запроса: между ними её могли сохранить из другой вкладки
  const row = getWorkbook(getRouterParam(event, 'id')!)
  const title = stringInput(body.title, 200) || row.title
  let icon = row.icon_file_id
  if (body.iconFileId !== undefined) {
    if (body.iconFileId === null) icon = null
    else if (isImageFile(body.iconFileId)) icon = body.iconFileId
    else throw httpError(400, 'Иконка не найдена')
  }
  let changed = false
  if (body.blocks !== undefined) {
    if (body.version !== row.version) throw httpError(409, WORKBOOK_CHANGED)
    changed = saveWorkbookBlocks(row, cleanBlocks(body.blocks))
  }
  if (title !== row.title || icon !== row.icon_file_id) {
    useDb().prepare('UPDATE workbooks SET title = ?, icon_file_id = ?, updated_at = ? WHERE id = ?').run(title, icon, Date.now(), row.id)
    changed = true
  }
  if (changed) broadcastWorkbook(row.id)
  const saved = getWorkbook(row.id)
  return { title: saved.title, version: saved.version, blocks: getBlocks(saved), iconUrl: iconUrl(saved.icon_file_id) }
})
