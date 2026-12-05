import Sortable, { type Options, type SortableEvent, type MoveEvent } from 'sortablejs'
import type { Ref } from 'vue'

export interface SortableMove {
  item: HTMLElement
  from: HTMLElement
  to: HTMLElement
  /** Индексы среди перетаскиваемых элементов (без промежутков и служебных узлов) */
  oldIndex: number
  newIndex: number
}

export interface UseSortableOptions extends Omit<Options, 'onEnd' | 'onMove' | 'onSort'> {
  /** Перестановка закончена. DOM к этому моменту уже возвращён в исходное состояние — порядок меняет Vue-модель. */
  onSort?: (move: SortableMove) => void
  onMove?: (evt: MoveEvent, original: Event) => boolean | -1 | 1 | void
  /** Вызывается до отката DOM: можно посмотреть соседей элемента на новом месте. */
  onEnd?: (evt: SortableEvent) => void
  disabled?: boolean
}

// Общие настройки SortableJS для всего сайта: анимация перестановки, перетаскивание за grip,
// одинаковое поведение мышью и пальцем (fallback вместо нативного HTML5 drag).
export const SORTABLE_DEFAULTS: Options = {
  animation: 180,
  easing: 'cubic-bezier(.2, 0, 0, 1)', // M3 standard
  handle: '[data-grip]',
  forceFallback: true,
  fallbackOnBody: true,
  fallbackTolerance: 4,
  delay: 220,
  delayOnTouchOnly: true,
  touchStartThreshold: 5,
  ghostClass: 'sortable-ghost',
  chosenClass: 'sortable-chosen',
  dragClass: 'sortable-drag',
  fallbackClass: 'sortable-fallback',
  scroll: true,
  bubbleScroll: true,
  scrollSensitivity: 80,
}

/**
 * Автопрокрутка при переносе. С scroll:true SortableJS на каждом движении ищет контейнер прокрутки от
 * document.elementFromPoint, а за пределами окна там null — и он падает (getRect(null)). Поэтому в начале
 * переноса контейнер задаётся явно: ближайший прокручиваемый предок списка (дальше bubbleScroll поднимается сам).
 * Если в опциях уже указан элемент, он и остаётся.
 */
export function scrollParent(el: HTMLElement): HTMLElement {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const css = getComputedStyle(node)
    if (/(auto|scroll)/.test(css.overflowX + css.overflowY)) return node
  }
  return (document.scrollingElement as HTMLElement | null) ?? document.documentElement
}
export function pinAutoScroll(instance: Sortable | undefined, list: HTMLElement) {
  if (!instance) return
  const current = instance.option('scroll')
  if (current === false || current instanceof HTMLElement && !(current as HTMLElement & { __sortableAuto?: boolean }).__sortableAuto) return
  const target = scrollParent(list) as HTMLElement & { __sortableAuto?: boolean }
  target.__sortableAuto = true
  instance.option('scroll', target)
}

/** Где стоял элемент до переноса: запоминается в onStart, чтобы вернуть DOM точно на место (с учётом промежутков и служебных узлов Vue). */
const origins = new WeakMap<HTMLElement, { parent: Node; next: Node | null }>()
export function rememberSortableOrigin(item: HTMLElement) {
  origins.set(item, { parent: item.parentNode!, next: item.nextSibling })
}
/** Возвращает элемент, перенесённый Sortable, на исходное место, чтобы DOM оставался под управлением Vue. */
export function revertSortableDom(evt: SortableEvent) {
  const origin = origins.get(evt.item)
  if (!origin) return
  origin.parent.insertBefore(evt.item, origin.next && origin.next.parentNode === origin.parent ? origin.next : null)
  origins.delete(evt.item)
}

export function useSortable(container: Ref<HTMLElement | null | undefined>, options: UseSortableOptions = {}) {
  let instance: Sortable | undefined
  const dragging = ref(false)

  function create(el: HTMLElement) {
    const { onSort, onEnd, onMove, onStart, ...rest } = options
    instance = Sortable.create(el, {
      ...SORTABLE_DEFAULTS,
      ...rest,
      onStart(evt) {
        pinAutoScroll(instance, el)
        rememberSortableOrigin(evt.item)
        dragging.value = true
        document.documentElement.classList.add('sortable-dragging')
        onStart?.(evt)
      },
      onMove: onMove ? (evt, original) => onMove(evt, original) as boolean | -1 | 1 | void : undefined,
      onEnd(evt) {
        dragging.value = false
        document.documentElement.classList.remove('sortable-dragging')
        const moved = evt.from !== evt.to || evt.oldIndex !== evt.newIndex
        const info = { item: evt.item, from: evt.from, to: evt.to, oldIndex: evt.oldDraggableIndex ?? 0, newIndex: evt.newDraggableIndex ?? 0 }
        onEnd?.(evt)
        if (moved) revertSortableDom(evt)
        if (moved) onSort?.(info)
      },
    })
  }

  onMounted(() => {
    watch(container, (el, _old, onCleanup) => {
      if (!el) return
      create(el)
      onCleanup(() => { instance?.destroy(); instance = undefined })
    }, { immediate: true })
  })
  onBeforeUnmount(() => { instance?.destroy(); instance = undefined; document.documentElement.classList.remove('sortable-dragging') })

  return {
    dragging,
    setOption<K extends keyof Options>(key: K, value: Options[K]) { instance?.option(key, value) },
    get instance() { return instance },
  }
}

/** Новый порядок массива после переноса элемента с oldIndex на newIndex. */
export function moveItem<T>(list: readonly T[], oldIndex: number, newIndex: number): T[] {
  const next = [...list]
  const [item] = next.splice(oldIndex, 1)
  next.splice(newIndex, 0, item!)
  return next
}
