// Режим темы: system / light / dark. Начальный класс на <html> ставит скрипт в <head> (nuxt.config),
// здесь — только переключение и слежение за системной темой.
export type ColorMode = 'system' | 'light' | 'dark'

const query = '(prefers-color-scheme: dark)'

function apply(mode: ColorMode) {
  const root = document.documentElement
  const dark = mode === 'dark' || (mode === 'system' && matchMedia(query).matches)
  root.classList.toggle('dark', dark)
  root.classList.toggle('light', !dark)
  root.dataset.colorMode = mode
}

export function useColorMode() {
  const mode = useState<ColorMode>('color-mode', () =>
    import.meta.client ? ((document.documentElement.dataset.colorMode as ColorMode) || 'system') : 'system',
  )

  function set(value: ColorMode) {
    mode.value = value
    try {
      if (value === 'system') localStorage.removeItem('color-mode')
      else localStorage.setItem('color-mode', value)
    } catch {}
    apply(value)
  }

  return { mode, set }
}

/** Один раз на приложение: следит за системной темой и включает плавные переходы после первого кадра. */
export function watchSystemColorMode() {
  const { mode } = useColorMode()
  onMounted(() => {
    const media = matchMedia(query)
    const update = () => {
      if (mode.value !== 'system') return
      apply('system')
    }
    media.addEventListener('change', update)
    onBeforeUnmount(() => media.removeEventListener('change', update))
    requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('theme-ready')))
  })
}
