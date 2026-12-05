export default defineEventHandler((event) => {
  requireTeacher(event)
  const rows = useDb().prepare('SELECT id, name, mime, size, created_at FROM files ORDER BY created_at DESC').all() as unknown as FileRecord[]
  return rows.map((f) => {
    const available = onDisk(f.id)
    return { ...f, available, url: available ? `/files/${f.id}` : '' }
  })
})
