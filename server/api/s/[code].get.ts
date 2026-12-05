// Проверка ссылки ученика до подключения к WebSocket — чтобы показать понятную ошибку
export default defineEventHandler((event) => {
  if (!findCopyByCode(getRouterParam(event, 'code')!)) throw httpError(404, 'Ссылка недействительна')
  return { ok: true }
})
