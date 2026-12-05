import { rm } from 'node:fs/promises'

export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const id = getRouterParam(event, 'id')!
  const res = useDb().prepare('DELETE FROM files WHERE id = ?').run(id)
  if (!res.changes) throw httpError(404, 'Файл не найден')
  await rm(filePath(id), { force: true })
  return { ok: true }
})
