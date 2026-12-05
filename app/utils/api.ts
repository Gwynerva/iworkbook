// Запросы к серверу: текст ошибки для пользователя и загрузка файлов.

/** Сообщение ошибки сервера (message, иначе statusMessage) или общее «Что-то пошло не так» */
export function errorText(e: unknown): string {
  const err = e as { data?: { message?: string; statusMessage?: string }; statusMessage?: string } | null
  return err?.data?.message || err?.data?.statusMessage || err?.statusMessage || 'Что-то пошло не так'
}

export interface StoredFile { id: string; name: string; mime: string; url: string; available: boolean }

/** Почему файл нельзя загрузить; undefined — можно */
export function fileProblem(file: File, options: { image?: boolean } = {}): string | undefined {
  if (file.size > 50 * 1024 * 1024) return 'Файл больше 50 МБ'
  if (options.image && !file.type.startsWith('image/')) return 'Выберите изображение'
}

/** Загрузить файл на сайт; kind 'icon' — иконка (тетради или сайта) */
export async function uploadFile(file: File, kind?: 'icon'): Promise<StoredFile> {
  const form = new FormData()
  form.append('file', file)
  const [saved] = await $fetch<StoredFile[]>(kind ? `/api/files?kind=${kind}` : '/api/files', { method: 'POST', body: form })
  if (!saved) throw new Error('Файл не сохранён')
  return saved
}
