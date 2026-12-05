// Сохранение состава копии ученика: личные блоки создаются, правятся, двигаются и удаляются (см. saveCopyBlocks)
export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const body = bodyObject<{ blocks: unknown; version: unknown }>(await readBody(event))
  // Копия читается после тела запроса; version — с какой версии начинали правку
  const copy = getCopy(getRouterParam(event, 'id')!)
  if (body.version !== copy.version) throw httpError(409, COPY_CHANGED)
  if (saveCopyBlocks(copy, body.blocks)) {
    broadcastState(copy.id)
    broadcastParticipants(copy.workbook_id)
  }
  return copyDoc(getCopy(copy.id))
})
