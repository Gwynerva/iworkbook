import { groupSections, type StructureBlock } from '#shared/sections'

/**
 * Разделы тетради: какие свёрнуты (запоминается в этом браузере), какой сейчас на экране,
 * переход к разделу из боковой навигации.
 */
export function useSections<B extends StructureBlock>(
  blocks: () => B[],
  storageKey: () => string,
  root: Ref<HTMLElement | undefined>,
) {
  const grouped = computed(() => groupSections(blocks()))
  const sections = computed(() => grouped.value.sections)
  const parentOf = computed(() => new Map(sections.value.map((s) => [s.id, s.parentId])))
  const collapsed = ref<string[]>([])

  watch(
    storageKey,
    (key) => {
      try {
        collapsed.value = JSON.parse(localStorage.getItem(`sections:${key}`) ?? '[]')
      } catch {
        collapsed.value = []
      }
    },
    { immediate: true },
  )
  watch(
    collapsed,
    (v) => {
      try {
        localStorage.setItem(`sections:${storageKey()}`, JSON.stringify(v))
      } catch {}
    },
    { deep: true },
  )

  function isCollapsed(sectionId: string) {
    return collapsed.value.includes(sectionId)
  }

  /** Блок спрятан, потому что свёрнут его раздел */
  function folded(blockId: string) {
    let id = grouped.value.sectionOf.get(blockId)
    if (id === blockId) id = parentOf.value.get(id)
    while (id) {
      if (isCollapsed(id)) return true
      id = parentOf.value.get(id)
    }
    return false
  }

  function toggle(sectionId: string) {
    collapsed.value = isCollapsed(sectionId) ? collapsed.value.filter((x) => x !== sectionId) : [...collapsed.value, sectionId]
  }

  function setAll(open: boolean) {
    collapsed.value = open ? [] : sections.value.map((s) => s.id)
  }

  async function reveal(id: string,includeSelf=true) {
    const parents = new Set<string>(includeSelf?[id]:[])
    let parent = parentOf.value.has(id)?parentOf.value.get(id):grouped.value.sectionOf.get(id)
    while (parent) { parents.add(parent); parent = parentOf.value.get(parent) }
    collapsed.value = collapsed.value.filter((x) => !parents.has(x))
    await nextTick()
  }

  async function go(id: string) {
    await reveal(id)
    const el=root.value?.querySelector<HTMLElement>(`#block-${CSS.escape(id)}, #${CSS.escape(id)}`)
    const scroller=el?.closest<HTMLElement>('[data-scroll-surface]')
    // Переход мгновенный: это навигация, а не анимация. Заголовок раздела встаёт сразу под липкой шапкой.
    const header=scroller?.querySelector<HTMLElement>('[data-presence-occlusion]')?.offsetHeight??0
    if(el&&scroller)scroller.scrollBy({top:el.getBoundingClientRect().top-scroller.getBoundingClientRect().top-header-8,behavior:'instant'})
    else el?.scrollIntoView({behavior:'instant',block:'start'})
  }

  // Текущий раздел — последний, чей заголовок уже прокручен к верху экрана (или панели).
  // Пока ни один не поднялся до этой линии (начало тетради), текущим считается первый видимый раздел.
  const active = ref('')
  let frame = 0
  function track() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(() => {
      const heads = [...(root.value?.querySelectorAll<HTMLElement>('[data-section-head]') ?? [])].filter((h) => h.getClientRects().length)
      const surface = root.value?.closest<HTMLElement>('[data-scroll-surface], .overflow-y-auto')
      const view = surface?.getBoundingClientRect() ?? { top: 0, bottom: innerHeight }
      const line = Math.max(0, view.top) + 140
      const passed = heads.filter((h) => h.getBoundingClientRect().top <= line).at(-1)
      const first = heads[0] && heads[0].getBoundingClientRect().top < view.bottom ? heads[0] : undefined
      active.value = (passed ?? first)?.dataset.sectionHead ?? ''
    })
  }
  // Тетрадь приходит по сети уже после монтирования, а панель может менять размер — пересчитываем и тогда,
  // иначе подсветка появилась бы только после первой прокрутки
  watch(() => blocks().map((b) => b.id).join(','), () => nextTick(track))
  watch(collapsed, () => nextTick(track), { deep: true })
  // Слушаем прокрутку только своей поверхности (панели ученика или страницы), а не всего документа
  let scroller: HTMLElement | Window | undefined
  let observer: ResizeObserver | undefined
  function attach(el: HTMLElement | undefined) {
    if (!el) return
    const next = el.closest<HTMLElement>('[data-scroll-surface]') ?? window
    if (next === scroller) return
    detach()
    scroller = next
    scroller.addEventListener('scroll', track, { passive: true })
    if (next instanceof HTMLElement) { observer = new ResizeObserver(track); observer.observe(next) }
  }
  function detach() { scroller?.removeEventListener('scroll', track); observer?.disconnect(); observer = undefined; scroller = undefined }
  onMounted(() => { attach(root.value); track() })
  watch(root, (el) => { attach(el); track() })
  onBeforeUnmount(() => { detach(); cancelAnimationFrame(frame) })

  return { sections, sectionOf: computed(() => grouped.value.sectionOf), isCollapsed, folded, toggle, setAll, reveal, go, active }
}
