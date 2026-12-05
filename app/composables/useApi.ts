/**
 * Действие с запросами к серверу, ошибка которого показывается уведомлением.
 * attempt возвращает результат действия, а при ошибке — undefined (после уведомления).
 */
export function useApi() {
  const { notify } = useDialogs()
  async function attempt<T>(run: () => Promise<T>): Promise<T | undefined> {
    try {
      return await run()
    } catch (e) {
      notify(errorText(e), { error: true })
      return undefined
    }
  }
  /** Выбранный в поле файл: проверка, загрузка, затем after с сохранённым файлом. Поле очищается сразу */
  async function upload<T>(event: Event, options: { image?: boolean; kind?: 'icon' }, after: (file: StoredFile) => Promise<T> | T) {
    const input = event.target as HTMLInputElement, file = input.files?.[0]
    input.value = ''
    if (!file) return undefined
    const problem = fileProblem(file, options)
    if (problem) { notify(problem, { error: true }); return undefined }
    return attempt(async () => after(await uploadFile(file, options.kind)))
  }
  return { attempt, upload, notify }
}
