import { positionKey, visiblePosition, jumpScrollDelta, type Rect } from '#shared/viewport'
import type { VisibleBlock, ViewportPosition } from '#shared/types'

/** Observe the scroll surface, not the page alone (also works inside an inspector). */
export function useViewportPresence(root: Ref<HTMLElement | undefined>, enabled: () => boolean = () => true) {
  function collect(): ViewportPosition {
    const surface = root.value
    if (!surface) return { blocks: [] }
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
    const blocks = enabled() ? [...surface.querySelectorAll<HTMLElement>('[data-view-block]')].filter((el) => el.getClientRects().length > 0).map((el) => ({ rect: el.getBoundingClientRect(), position: { blockId: el.dataset.viewBlock!, scope: el.dataset.hwId ? 'homework' : 'main', hwId: el.dataset.hwId, code: el.dataset.code, progress: 0 } as VisibleBlock })) : []
    const current = visiblePosition(blocks, viewport)
    if (current.primary) {
      const el = [...surface.querySelectorAll<HTMLElement>('[data-view-block]')].find((el) => el.dataset.viewBlock === current.primary!.blockId && (el.dataset.hwId || undefined) === current.primary!.hwId)
      const center = Math.max(viewport.top, Math.min(viewport.bottom, (viewport.top + viewport.bottom) / 2))
      // Ближайшая к середине экрана группа слов упражнения: её положение уточняет место внутри длинного блока
      let anchor: HTMLElement | undefined, best = Infinity
      for (const a of el?.querySelectorAll<HTMLElement>('[data-g]') ?? []) {
        const r = a.getBoundingClientRect()
        if (r.bottom < viewport.top || r.top > viewport.bottom) continue
        const distance = Math.abs(r.top - center)
        if (distance < best) { best = distance; anchor = a }
      }
      if (anchor) current.primary.offset = { kind: 'token', value: Number(anchor.dataset.token ?? anchor.dataset.g) }
    }
    return current
  }
  async function jump(target: VisibleBlock, reveal?: (id: string) => Promise<void>, current: () => boolean = () => true) {
    if (reveal) await reveal(target.blockId)
    await nextTick()
    if (!current()) return false
    const el = [...(root.value?.querySelectorAll<HTMLElement>('[data-view-block]') ?? [])].find((el) => positionKey({ blockId: el.dataset.viewBlock!, scope: el.dataset.hwId ? 'homework' : 'main', hwId: el.dataset.hwId, progress: 0 }) === positionKey(target))
    if (!el) return false
    const anchor = target.offset ? [...el.querySelectorAll<HTMLElement>('[data-token]')].find((a) => Number(a.dataset.token) === target.offset!.value) : undefined
    const scroller=el.closest<HTMLElement>('[data-scroll-surface]')
    if(!scroller)return false
    const area=scroller.getBoundingClientRect()
    const viewport={top:Math.max(0,area.top),bottom:Math.min(innerHeight,area.bottom),left:area.left,right:area.right}
    for(const overlay of root.value?.querySelectorAll<HTMLElement>('[data-presence-occlusion]')||[]) {
      const rect=overlay.getBoundingClientRect()
      if(rect.top<=viewport.top+1&&rect.bottom>viewport.top)viewport.top=Math.min(viewport.bottom,rect.bottom)
    }
    scroller.scrollBy({top:jumpScrollDelta(el.getBoundingClientRect(),viewport,target.progress,anchor?.getBoundingClientRect()),behavior:'instant'})
    return true
  }
  return { jump, collect }
}
