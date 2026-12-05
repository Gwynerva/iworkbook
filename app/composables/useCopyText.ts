/** Скопировать текст в буфер обмена; copied — ключ последнего скопированного (2 с), для значка «скопировано» */
export function useCopyText() {
  const { notify } = useDialogs()
  const copied = ref('')
  let timer: ReturnType<typeof setTimeout> | undefined
  async function copy(text: string, key = text) {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      notify('Не удалось скопировать: скопируйте вручную', { error: true })
      return false
    }
    copied.value = key
    clearTimeout(timer)
    timer = setTimeout(() => (copied.value = ''), 2000)
    return true
  }
  onScopeDispose(() => clearTimeout(timer))
  return { copied, copy }
}
