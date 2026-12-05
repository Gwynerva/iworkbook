import { sectionLevel } from './blocks/registry'
import { groupSections } from './sections'
import type { Block, CopyBlock } from './blocks/types'

export type Placement = 'before' | 'after' | 'inside'
export interface BlockDrop { id: string | null; placement: Placement }

/**
 * Дерево блоков: родитель (по groupSections), конец перемещаемого вместе с блоком отрезка и уровень раздела.
 * Мастер-раздел увозит с собой и все идущие за ним собственные блоки копии, личный раздел — только собственные.
 */
function blockTree(blocks: CopyBlock[]) {
  const { sections, sectionOf } = groupSections(blocks)
  const parentOf = new Map(sections.map((s) => [s.id, s.parentId]))
  const result = new Map<string, { parent: string | null; end: number; level: number }>()
  blocks.forEach((b, i) => {
    const level = sectionLevel(b)
    let end = i + 1
    if (level) {
      const deeper = (n: CopyBlock) => !sectionLevel(n) || sectionLevel(n) > level
      const inside = (n: CopyBlock) => (b.own ? !!n.own && deeper(n) : !!n.own || deeper(n))
      while (end < blocks.length && inside(blocks[end]!)) end++
    }
    result.set(b.id, { parent: (level ? parentOf.get(b.id) : sectionOf.get(b.id)) ?? null, end, level })
  })
  return result
}

export function blockRange<B extends Block>(blocks: B[], id: string) {
  const start = blocks.findIndex((b) => b.id === id)
  return start < 0 ? [] : blocks.slice(start, blockTree(blocks).get(id)!.end)
}

/** One operation for dragging, keyboard and tap-to-place. Does not mutate input. */
export function moveBlock<B extends Block>(blocks: B[], source: string, drop: BlockDrop): B[] | undefined {
  const tree = blockTree(blocks), meta = tree.get(source), start = blocks.findIndex((b) => b.id === source)
  if (!meta || start < 0) return
  const moving = blocks.slice(start, meta.end), ids = new Set(moving.map((b) => b.id))
  if (drop.id !== null && (!tree.has(drop.id) || ids.has(drop.id))) return
  const target = drop.id === null ? undefined : blocks.find((b) => b.id === drop.id)
  if (drop.placement === 'inside' && target && target.type !== 'section') return
  const parent = drop.id === null ? null : drop.placement === 'inside' ? drop.id : tree.get(drop.id)!.parent
  const level = parent ? (tree.get(parent)?.level || 0) + 1 : 1
  const shift = moving[0]!.type === 'section' ? level - sectionLevel(moving[0]!) : 0
  if (moving.some((b) => b.type === 'section' && (sectionLevel(b) + shift > 3 || sectionLevel(b) + shift < 1))) return
  const remaining = blocks.filter((b) => !ids.has(b.id))
  const other = blockTree(remaining)
  const at = drop.id === null ? remaining.length : drop.placement === 'before' ? remaining.findIndex((b) => b.id === drop.id) : other.get(drop.id)!.end
  remaining.splice(at, 0, ...moving.map((b) => (b.type === 'section' && shift ? { ...b, content: { level: sectionLevel(b) + shift } } : b)))
  return remaining
}

export function dropLabel(drop: BlockDrop, title: (id: string) => string) {
  return drop.id === null ? 'В конец тетради' : `${drop.placement === 'inside' ? 'В конец раздела' : drop.placement === 'before' ? 'Перед' : 'После'} «${title(drop.id)}»`
}
