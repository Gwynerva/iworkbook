import Sortable, { type SortableEvent } from 'sortablejs'
import type { Directive } from 'vue'
import { SORTABLE_DEFAULTS, pinAutoScroll, revertSortableDom, rememberSortableOrigin, type UseSortableOptions } from '~/composables/useSortable'

// v-sortable: SortableJS для динамических списков (их много и они появляются/исчезают, как даты и подразделы ДЗ).
// Значение — опции useSortable; DOM после переноса возвращается назад, порядок меняет модель через onSort.
type El = HTMLElement & { __sortable?: Sortable; __sortableOptions?: UseSortableOptions }

function options(el: El): Sortable.Options {
  return {
    ...SORTABLE_DEFAULTS,
    onStart(evt) {
      pinAutoScroll(el.__sortable, el)
      rememberSortableOrigin(evt.item)
      document.documentElement.classList.add('sortable-dragging')
      el.__sortableOptions?.onStart?.(evt)
    },
    onMove(evt, original) {
      return el.__sortableOptions?.onMove?.(evt, original) as boolean | -1 | 1 | void
    },
    onEnd(evt: SortableEvent) {
      document.documentElement.classList.remove('sortable-dragging')
      const o = el.__sortableOptions
      const moved = evt.from !== evt.to || evt.oldIndex !== evt.newIndex
      const info = { item: evt.item, from: evt.from, to: evt.to, oldIndex: evt.oldDraggableIndex ?? 0, newIndex: evt.newDraggableIndex ?? 0 }
      o?.onEnd?.(evt)
      if (moved) revertSortableDom(evt)
      if (moved) o?.onSort?.(info)
    },
  }
}

function sync(el: El, value: UseSortableOptions) {
  el.__sortableOptions = value
  const { onSort, onEnd, onMove, onStart, ...rest } = value
  for (const [key, v] of Object.entries(rest)) el.__sortable?.option(key as keyof Sortable.Options, v as never)
}

const directive: Directive<El, UseSortableOptions> = {
  mounted(el, { value }) {
    el.__sortableOptions = value
    const { onSort, onEnd, onMove, onStart, ...rest } = value
    el.__sortable = Sortable.create(el, { ...options(el), ...rest })
  },
  updated(el, { value }) { sync(el, value) },
  beforeUnmount(el) {
    el.__sortable?.destroy()
    el.__sortable = undefined
    document.documentElement.classList.remove('sortable-dragging')
  },
}

export default defineNuxtPlugin((app) => {
  app.vueApp.directive('sortable', directive)
})
