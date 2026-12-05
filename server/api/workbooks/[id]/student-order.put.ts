// Порядок учеников в ленте занятия: учитель переставляет карточки перетаскиванием.
// Принимаются только ученики этой тетради; не упомянутые остаются после них в прежнем порядке.
export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const { ids } = bodyObject<{ ids: unknown }>(await readBody(event))
  if (!Array.isArray(ids) || ids.some((id) => typeof id !== 'string')) throw httpError(400, 'Нужен список учеников')
  const row = getWorkbook(getRouterParam(event, 'id')!)
  const own = orderedCopies(row.id)
  const byId = new Map(own.map((c) => [c.id, c]))
  const wanted = [...new Set(ids as string[])].filter((id) => byId.has(id))
  const selected = new Set(wanted)
  const order = [...wanted.map((id) => byId.get(id)!), ...own.filter((c) => !selected.has(c.id))]
  transaction(useDb(), () => {
    order.forEach((copy, i) => {
      if (copy.settings.order === i) return
      copy.settings.order = i
      saveSettings(copy)
    })
  })
  broadcastWorkbook(row.id)
  return { ok: true }
})
