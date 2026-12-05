// Все ученики всех тетрадей: последние активные — выше, ещё не заходившие — в конце
export default defineEventHandler((event) => {
  requireTeacher(event)
  const workbooks = useDb().prepare('SELECT id, title, icon_file_id FROM workbooks').all() as { id: string; title: string; icon_file_id: string | null }[]
  const students = workbooks.flatMap((w) => {
    ensureStudentColors(w.id)
    const workbookIcon = iconUrl(w.icon_file_id)
    return copiesOf(w.id).map((c) => ({ ...studentRow(c), workbookId: w.id, workbookTitle: w.title, workbookIcon }))
  })
  return students.sort((a, b) => (b.lastActiveAt ?? -1) - (a.lastActiveAt ?? -1) || a.alias.localeCompare(b.alias, 'ru'))
})
