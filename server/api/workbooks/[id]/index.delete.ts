export default defineEventHandler((event) => {
  requireTeacher(event)
  const row = getWorkbook(getRouterParam(event, 'id')!)
  closeWorkbook(row.id)
  useDb().prepare('DELETE FROM workbooks WHERE id = ?').run(row.id)
  return { ok: true }
})
