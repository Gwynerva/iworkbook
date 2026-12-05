let clearHighlight: (() => void) | undefined

/** Navigate within the target's own pane. Native scrolling clamps at either end. */
export function jumpToElement(el: HTMLElement | null | undefined, align = true) {
  if (!el) return
  if (align) {
    const surface = el.closest<HTMLElement>('[data-scroll-surface]')
    const top = Math.max(0, surface?.getBoundingClientRect().top ?? 0)
    const header = surface?.querySelector<HTMLElement>('[data-presence-occlusion]')
    const visibleTop = Math.max(top, header?.getBoundingClientRect().bottom ?? top)
    ;(surface ?? window).scrollBy({ top: el.getBoundingClientRect().top - visibleTop - 48, behavior: 'instant' })
  }

  clearHighlight?.()
  const layer = document.createElement('span')
  layer.className = 'jump-highlight'
  layer.setAttribute('aria-hidden', 'true')
  const positioned = getComputedStyle(el).position === 'static'
  if (positioned) el.classList.add('jump-highlight-parent')
  el.append(layer)
  const timer = window.setTimeout(() => clearHighlight?.(), 5000)
  clearHighlight = () => {
    window.clearTimeout(timer)
    layer.remove()
    if (positioned) el.classList.remove('jump-highlight-parent')
    clearHighlight = undefined
  }
}

export function jumpToBlock(root: HTMLElement | undefined, id: string) {
  const escaped = CSS.escape(id)
  const candidates = root?.querySelectorAll<HTMLElement>(`#block-${escaped}, [data-view-block="${escaped}"]`)
  jumpToElement(Array.from(candidates ?? []).find(el => el.getClientRects().length))
}
