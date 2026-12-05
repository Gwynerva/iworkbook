// Ручной порядок тетрадей в кабинете
export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const { ids } = bodyObject<{ ids: unknown }>(await readBody(event))
  const db = useDb()
  const existing = (db.prepare('SELECT id FROM workbooks').all() as { id: string }[]).map((r) => r.id)
  if (!Array.isArray(ids) || ids.length !== existing.length || new Set(ids).size !== ids.length || !ids.every((id) => existing.includes(id))) {
    throw httpError(400, 'Список тетрадей устарел, обновите страницу')
  }
  const update = db.prepare('UPDATE workbooks SET position = ? WHERE id = ?')
  transaction(db, () => ids.forEach((id, i) => update.run(i, id)))
  return { ok: true }
})
