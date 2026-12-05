import { positionKey, visiblePosition, jumpScrollDelta, type Rect } from '#shared/viewport'
import type { VisibleBlock, ViewportPosition } from '#shared/types'

/** Observe the scroll surface, not the page alone (also works inside an inspector). */
export function useViewportPresence(root: Ref<HTMLElement | undefined>, enabled: () => boolean = () => true) {
  const focus = shallowRef<ViewportPosition['focus']>()
  let actionElement: Element | undefined

  function record(event: Event) {
    if (!event.isTrusted || !enabled() || !(event.target instanceof Element)) return false
    if (event instanceof KeyboardEvent && (!['Enter', ' '].includes(event.key) || event.ctrlKey || event.metaKey || event.altKey)) return false
    const el = event.target.closest<HTMLElement>('[data-view-block]')
    if (!el || !root.value?.contains(el)) return false
    const rect = el.getBoundingClientRect()
    const control = event.target.getBoundingClientRect()
    const point = event instanceof MouseEvent && event.detail !== 0 ? event.clientY : (control.top + control.bottom) / 2
    const token = event.target.closest<HTMLElement>('[data-token]')?.dataset.token
    const field = event.target.closest<HTMLElement>('[data-presence-field]')?.dataset.presenceField
    actionElement = event.target === el ? undefined : event.target
    focus.value = { at: Date.now(), target: {
      ...positionOf(el), progress: Math.min(1, Math.max(0, (point - rect.top) / Math.max(1, rect.height))),
      ...(token !== undefined && { offset: { kind: 'token', value: Number(token) } }),
      ...(field !== undefined && { offset: { kind: 'field', value: Number(field) } }),
    } }
    return true
  }

  function bounds(surface: HTMLElement): Rect {
    const vv = window.visualViewport
    let viewport: Rect = { top: vv?.offsetTop ?? 0, left: vv?.offsetLeft ?? 0, bottom: (vv?.offsetTop ?? 0) + (vv?.height ?? innerHeight), right: (vv?.offsetLeft ?? 0) + (vv?.width ?? innerWidth) }
    for (let node: HTMLElement | null = surface; node; node = node.parentElement) {
      const style = getComputedStyle(node)
      if (node !== surface && !/(auto|scroll|hidden|clip)/.test(style.overflow + style.overflowY + style.overflowX)) continue
      const rect = node.getBoundingClientRect()
      viewport = { top: Math.max(viewport.top, rect.top), bottom: Math.min(viewport.bottom, rect.bottom), left: Math.max(viewport.left, rect.left), right: Math.min(viewport.right, rect.right) }
    }
    for (const overlay of surface.querySelectorAll<HTMLElement>('[data-presence-occlusion]')) {
      const rect = overlay.getBoundingClientRect()
      if (rect.top <= viewport.top + 1 && rect.bottom > viewport.top) viewport.top = Math.min(viewport.bottom,rect.bottom)
    }
    return viewport
  }

  function positionOf(el: HTMLElement): VisibleBlock {
    return {
      blockId: el.dataset.viewBlock!, scope: el.dataset.hwId ? 'homework' : 'main',
      hwId: el.dataset.hwId, code: el.dataset.code, progress: 0,
    }
  }

  function collect(): ViewportPosition {
    const surface = root.value
    if (!surface || !enabled()) return { blocks: [] }
    if (document.hidden) return { blocks: [], focus: focus.value }
    const viewport = bounds(surface)
    const elements = Array.from(surface.querySelectorAll<HTMLElement>('[data-view-block]'))
    const blocks = elements.map(el => ({ rect: el.getBoundingClientRect(), position: positionOf(el) }))
    const current = visiblePosition(blocks, viewport, focus.value)
    if (current.primary) {
      const el = elements.find(el => positionKey(positionOf(el)) === positionKey(current.primary!))
      const action = focus.value?.target
      if (el && action && positionKey(action) === positionKey(current.primary)) {
        const rect = el.getBoundingClientRect()
        const clickedY = rect.top + rect.height * action.progress
        const control = actionElement && el.contains(actionElement) ? actionElement.getBoundingClientRect() : undefined
        const y = control && control.height > 0 && control.height < viewport.bottom - viewport.top ? (control.top + control.bottom) / 2 : clickedY
        if (y >= viewport.top && y <= viewport.bottom && (!control || (control.right > viewport.left && control.left < viewport.right))) {
          current.primary = { ...current.primary, progress: Math.min(1, Math.max(0, (y - rect.top) / rect.height)), offset: action.offset }
          return current
        }
      }
      const center = Math.max(viewport.top, Math.min(viewport.bottom, (viewport.top + viewport.bottom) / 2))
      // Ближайшая к середине экрана группа слов упражнения: её положение уточняет место внутри длинного блока
      let anchor: HTMLElement | undefined, best = Infinity
      for (const a of el?.querySelectorAll<HTMLElement>('[data-g]') ?? []) {
        const r = a.getBoundingClientRect()
        if (!r.height || r.right <= viewport.left || r.left >= viewport.right || r.bottom < viewport.top || r.top > viewport.bottom) continue
        const distance = Math.abs(r.top - center)
        if (distance < best) { best = distance; anchor = a }
      }
      if (anchor) current.primary.offset = { kind: 'token', value: Number(anchor.dataset.token ?? anchor.dataset.g) }
    }
    return current
  }
  async function jump(target: VisibleBlock, reveal?: (id: string) => Promise<void>, current: () => boolean = () => true, highlight = false) {
    if (reveal) await reveal(target.blockId)
    await nextTick()
    if (!current()) return false
    const el = [...(root.value?.querySelectorAll<HTMLElement>('[data-view-block]') ?? [])].find((el) => positionKey(positionOf(el)) === positionKey(target))
    if (!el) return false
    const offset = target.offset
    const anchor = offset && el.querySelector<HTMLElement>(offset.kind === 'field'
      ? `[data-presence-field="${offset.value}"]` : `[data-token="${offset.value}"]`)
    if (highlight && !anchor && !target.progress) {
      jumpToElement(el)
      return true
    }
    const scroller=el.closest<HTMLElement>('[data-scroll-surface]')
    if(!scroller)return false
    const viewport = bounds(root.value!)
    scroller.scrollBy({top:jumpScrollDelta(el.getBoundingClientRect(),viewport,target.progress,anchor?.getBoundingClientRect()),behavior:'instant'})
    if (highlight) jumpToElement(el, false)
    return true
  }
  return { jump, collect, focus, record }
}
