import type { VisibleBlock, ViewportPosition } from './types'

export interface Rect { top: number; bottom: number; left: number; right: number }
export interface BlockRect { position: VisibleBlock; rect: Rect }

export function visiblePosition(blocks: BlockRect[], viewport: Rect, focus?: ViewportPosition['focus']): ViewportPosition {
  const candidates = blocks.flatMap(({ position, rect }) => {
    const height = rect.bottom - rect.top
    const visibleHeight = Math.max(0, Math.min(rect.bottom, viewport.bottom) - Math.max(rect.top, viewport.top))
    const width = Math.max(0, Math.min(rect.right, viewport.right) - Math.max(rect.left, viewport.left))
    const focused = !!focus && samePosition(position, focus.target)
    if (height <= 0 || width <= 0 || visibleHeight <= 0 || (!focused && visibleHeight < Math.min(32, height / 2))) return []
    const center = (viewport.top + viewport.bottom) / 2
    return [{ position: { ...position, progress: Math.min(1, Math.max(0, (center - rect.top) / height)) }, area: visibleHeight * width, distance: Math.max(rect.top - center, center - rect.bottom, 0) }]
  })
  const selected = candidates.find(c => focus && samePosition(c.position, focus.target))
  const ranked = candidates.sort((a, b) => a.distance - b.distance || b.area - a.area)
  const primary = selected?.position ?? ranked[0]?.position
  return { blocks: ranked.map(c => c.position), primary, ...(focus && { focus }) }
}

export function positionKey(p: VisibleBlock) { return `${p.scope}:${p.hwId ?? ''}:${p.blockId}` }

/** Scroll only the participant's own surface, without moving the room grid. */
export function jumpScrollDelta(block:Rect,viewport:Rect,progress:number,anchor?:Rect) {
  const center=(viewport.top+viewport.bottom)/2
  if(anchor)return (anchor.top+anchor.bottom)/2-center
  return progress>0 ? block.top+(block.bottom-block.top)*progress-center : block.top-viewport.top-8
}

/** Одно и то же место: тот же блок в той же части (тетрадь или задание ДЗ) */
export function samePosition(a: VisibleBlock, b: VisibleBlock) { return positionKey(a) === positionKey(b) }
