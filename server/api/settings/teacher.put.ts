export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const { name } = bodyObject<{ name: unknown }>(await readBody(event))
  setSetting('teacher_name', teacherNameInput(name))
  return { ok: true }
})
