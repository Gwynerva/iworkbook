export default defineEventHandler((event) => {
  requireTeacher(event)
  const row = getWorkbook(getRouterParam(event, 'id')!)
  ensureStudentColors(row.id)
  return {
    id: row.id,
    title: row.title,
    iconUrl: iconUrl(row.icon_file_id),
    version: row.version,
    blocks: getBlocks(row),
    availableFileIds: (useDb().prepare('SELECT id FROM files').all() as { id: string }[]).map(({ id }) => id).filter(onDisk),
    copies: orderedCopies(row.id).map(studentRow),
  }
})
