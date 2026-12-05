// Иконка всего сайта: первая иконка в шапках и favicon
export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const { fileId } = bodyObject<{ fileId: unknown }>(await readBody(event))
  if (fileId === null) {
    deleteSetting(SITE_ICON)
    return { siteIconUrl: null }
  }
  if (!isImageFile(fileId)) throw httpError(400, 'Иконка не найдена')
  setSetting(SITE_ICON, fileId)
  return { siteIconUrl: iconUrl(fileId) }
})
