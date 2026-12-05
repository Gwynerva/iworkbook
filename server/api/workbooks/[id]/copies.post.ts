export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const alias = stringInput(bodyObject<{ alias: unknown }>(await readBody(event)).alias, 80)
  if (!alias) throw httpError(400, 'Укажите имя ученика')
  const row = getWorkbook(getRouterParam(event, 'id')!)
  return { id: createCopy(row.id, alias) }
})
