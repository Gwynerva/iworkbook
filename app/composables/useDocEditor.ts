// Редактирование документа (мастер-тетради или копии ученика) с явным сохранением.
// Правки живут только в памяти вкладки: автосохранения и черновиков нет. Документ считается изменённым,
// только если его канонический вид отличается от сохранённого, — цепочка правок, вернувшая всё
// как было, правкой не считается. Уйти со страницы с несохранёнными правками можно лишь подтвердив
// выход; после этого правки просто пропадают.
import type { RouteLocationNormalized } from 'vue-router'

/** Документ сериализуем по построению, поэтому копия через JSON точна и снимает реактивные обёртки */
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))

export function useDocEditor<T>(options: {
  /** Документ в том виде, в каком он сохранён на сервере */
  initial: T
  /** Канонический вид документа (shared/blocks/canonical) */
  canonical: (doc: T) => string
  /** Сохраняет документ и возвращает его в том виде, в каком он лёг на сервер. Пока идёт сохранение (saving), документ не правят */
  save: (doc: T) => Promise<T>
  /** Переход внутри той же страницы, который закрывает этот редактор */
  leaves?: (to: RouteLocationNormalized, from: RouteLocationNormalized) => boolean
}) {
  const { confirm } = useDialogs()
  const { attempt } = useApi()
  const doc = ref(clone(options.initial)) as Ref<T>
  /** Документ в сохранённом виде: с ним сравниваются правки */
  const saved = shallowRef(clone(options.initial))
  const baseline = ref(options.canonical(options.initial))
  const saving = ref(false)
  const dirty = computed(() => options.canonical(doc.value) !== baseline.value)

  async function save(): Promise<boolean> {
    if (saving.value || !dirty.value) return !dirty.value
    saving.value = true
    // Ошибка (в том числе 409 — документ уже сохранили в другой вкладке) показывается уведомлением
    const stored = await attempt(() => options.save(clone(doc.value)))
    if (stored !== undefined) {
      saved.value = clone(stored)
      baseline.value = options.canonical(stored)
      // Пока шёл запрос, редактор был только для чтения (saving): показываем документ таким, каким его сохранил сервер.
      // Так в копии появляются прежние версии «С», и следующее сохранение их не потеряет
      doc.value = stored
    }
    saving.value = false
    return stored !== undefined
  }

  let leaving = false
  async function mayLeave() {
    if (!dirty.value || leaving) return true
    const ok = await confirm({ title: 'Уйти без сохранения?', text: 'Несохранённые изменения будут потеряны.', confirmLabel: 'Уйти', cancelLabel: 'Остаться' })
    if (ok) leaving = true
    return ok
  }
  onBeforeRouteLeave(async () => (await mayLeave()) || false)
  onBeforeRouteUpdate(async (to, from) => (options.leaves?.(to, from) ? (await mayLeave()) || false : true))

  // Закрытие и перезагрузка вкладки: браузер сам спрашивает подтверждение
  function beforeUnload(event: BeforeUnloadEvent) {
    if (dirty.value && !leaving) event.preventDefault()
  }
  onMounted(() => window.addEventListener('beforeunload', beforeUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', beforeUnload))

  return { doc, saved, dirty, saving, save, mayLeave, discard: () => { leaving = true } }
}
