// Скачать мастер-тетрадь архивом: блоки и вложенные файлы (см. shared/blocks/exchange.ts)
export default defineEventHandler((event) => {
  requireTeacher(event)
  const row = getWorkbook(getRouterParam(event, 'id')!)
  const name = row.title.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').trim().slice(0, 80) || 'Тетрадь'
  setResponseHeaders(event, {
    'Content-Type': 'application/zip',
    'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(`${name}.zip`)}`,
    'Cache-Control': 'no-store',
  })
  return Buffer.from(exportWorkbook(row))
})
