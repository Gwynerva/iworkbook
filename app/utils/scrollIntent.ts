const SCROLL_KEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Spacebar'])

/** Listen to input, never to scroll events: scrollIntoView produces real scroll events too. */
export function listenForScrollIntent(surface: HTMLElement, cancel: () => void): () => void {
  let touch: { id: number; x: number; y: number } | undefined
  function wheel(e: WheelEvent) {
    if (!e.defaultPrevented && !e.ctrlKey && (e.deltaY !== 0 || e.deltaX !== 0)) cancel()
  }
  function key(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null
    if (e.defaultPrevented || !SCROLL_KEYS.has(e.key)) return
    const panel = target?.closest?.('[data-panel]')
    if (panel && !panel.contains(surface)) return
    if (target?.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="slider"]')) return
    if ((e.key === ' ' || e.key === 'Spacebar') && target?.closest?.('button, a, summary, [role="button"]')) return
    cancel()
  }
  function down(e: PointerEvent) {
    if (e.defaultPrevented) return
    if (e.button === 1) { cancel(); return }
    if (e.button !== 0) return
    if (e.pointerType === 'touch' || e.pointerType === 'pen') touch = { id: e.pointerId, x: e.clientX, y: e.clientY }
    const r = surface.getBoundingClientRect()
    // Native scrollbar gutters, including a left-hand scrollbar in RTL layouts.
    const gutter = e.clientX < r.left + surface.clientLeft || e.clientX >= r.left + surface.clientLeft + surface.clientWidth
    if (gutter && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom && surface.scrollHeight > surface.clientHeight) cancel()
  }
  function move(e: PointerEvent) {
    if (!touch || touch.id !== e.pointerId || e.defaultPrevented) return
    if (Math.hypot(e.clientX - touch.x, e.clientY - touch.y) >= 8) { touch = undefined; cancel() }
  }
  function up() { touch = undefined }
  function pointerCancel() { if (touch) cancel(); touch = undefined }
  surface.addEventListener('wheel', wheel, { passive: true })
  surface.ownerDocument.addEventListener('keydown', key)
  surface.addEventListener('pointerdown', down)
  surface.addEventListener('pointermove', move, { passive: true })
  surface.addEventListener('pointerup', up)
  surface.addEventListener('pointercancel', pointerCancel)
  return () => {
    surface.removeEventListener('wheel', wheel)
    surface.ownerDocument.removeEventListener('keydown', key)
    surface.removeEventListener('pointerdown', down)
    surface.removeEventListener('pointermove', move)
    surface.removeEventListener('pointerup', up)
    surface.removeEventListener('pointercancel', pointerCancel)
  }
}
