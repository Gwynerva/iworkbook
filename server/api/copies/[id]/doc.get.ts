// Полный состав копии ученика для редактора копии: мастер-блоки (только для чтения) и собственные блоки
export default defineEventHandler((event) => {
  requireTeacher(event)
  const copy = getCopy(getRouterParam(event, 'id')!)
  return copyDoc(copy)
})
