export default defineEventHandler((event) => {
  requireTeacher(event)
  const rows = useDb()
    .prepare(
      `SELECT w.*, (SELECT COUNT(*) FROM copies c WHERE c.workbook_id = w.id) AS copies
       FROM workbooks w ORDER BY w.position, w.updated_at DESC`,
    )
    .all() as unknown as (WorkbookRow & { copies: number })[]
  return rows.map((w) => ({
    id: w.id,
    title: w.title,
    updatedAt: w.updated_at,
    copies: w.copies,
    iconUrl: iconUrl(w.icon_file_id),
    ...blockCounts(getBlocks(w)),
  }))
})
