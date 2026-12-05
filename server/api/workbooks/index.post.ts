export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const { title } = bodyObject<{ title: unknown }>((await readBody(event)) ?? {})
  return { id: createWorkbook(stringInput(title, 200) || 'Новая тетрадь') }
})
