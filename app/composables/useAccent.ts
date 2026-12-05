// Акцентный цвет интерфейса. Начальное значение (сохранённое или случайное для нового посетителя)
// ставит скрипт в <head> (nuxt.config) — атрибут data-accent на <html>; здесь только переключение.
import { ACCENTS, ACCENT_IDS, type AccentId } from '#shared/accents.generated'

const KEY = 'accent'

function current(): AccentId {
  const id = import.meta.client ? document.documentElement.dataset.accent : undefined
  return (id && ACCENT_IDS.includes(id) ? id : ACCENTS[0].id) as AccentId
}

export function useAccent() {
  const accent = useState<AccentId>('accent', current)

  function set(id: AccentId) {
    if (!ACCENT_IDS.includes(id)) return
    accent.value = id
    document.documentElement.dataset.accent = id
    try { localStorage.setItem(KEY, id) } catch {}
  }

  return { accent, accents: ACCENTS, set }
}

/** Один раз на приложение: цвет, выбранный в другой вкладке, сразу применяется и здесь. */
export function watchAccent() {
  const { accent } = useAccent()
  onMounted(() => {
    const sync = (e: StorageEvent) => {
      if (e.key !== KEY || !e.newValue || !ACCENT_IDS.includes(e.newValue)) return
      accent.value = e.newValue as AccentId
      document.documentElement.dataset.accent = e.newValue
    }
    addEventListener('storage', sync)
    onBeforeUnmount(() => removeEventListener('storage', sync))
  })
}
