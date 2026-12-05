// Единые диалоги подтверждения и ввода и короткие уведомления (snackbar) вместо нативных
// confirm / prompt / alert. Рисует их <UiHost /> в app.vue.
export interface ConfirmOptions {
  title: string
  text?: string
  confirmLabel?: string
  cancelLabel?: string
  /** Необратимое действие: красная кнопка, иконка удаления */
  danger?: boolean
}
export interface PromptOptions {
  title: string
  text?: string
  label: string
  value?: string
  placeholder?: string
  maxlength?: number
  confirmLabel?: string
}
export type DialogRequest =
  | ({ id: number; kind: 'confirm'; resolve: (ok: boolean) => void } & ConfirmOptions)
  | ({ id: number; kind: 'prompt'; resolve: (value: string | null) => void } & PromptOptions)
export interface Notice { id: number; text: string; error: boolean }

const requests = () => useState<DialogRequest[]>('ui-dialogs', () => [])
const notices = () => useState<Notice[]>('ui-notices', () => [])
let noticeId = 0, requestId = 0

export function useDialogs() {
  const queue = requests(), list = notices()

  /** Спросить «да / нет». Закрытие окна без ответа — «нет». */
  function confirm(options: ConfirmOptions) {
    return new Promise<boolean>((resolve) => { queue.value = [...queue.value, { id: ++requestId, kind: 'confirm', resolve, ...options }] })
  }
  /** Спросить строку. Отмена — null, иначе обрезанный текст (может быть пустым). */
  function prompt(options: PromptOptions) {
    return new Promise<string | null>((resolve) => { queue.value = [...queue.value, { id: ++requestId, kind: 'prompt', resolve, ...options }] })
  }
  /** Короткое сообщение внизу экрана; ошибки висят дольше. */
  function notify(text: string, options: { error?: boolean } = {}) {
    const id = ++noticeId
    list.value = [...list.value.slice(-2), { id, text, error: !!options.error }]
    setTimeout(() => dismiss(id), options.error ? 8000 : 4000)
  }
  function dismiss(id: number) { list.value = list.value.filter((n) => n.id !== id) }

  return { confirm, prompt, notify, dismiss, queue, notices: list }
}
