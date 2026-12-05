// Состав копии ученика. Копия не хранит мастер-блоки: она хранит только собственные блоки
// (личные «Л» и прежние версии «С») с якорями, а полный список собирается функцией materialize.
// Обратная операция — anchorsFrom: из полного списка выводятся якоря. Обе детерминированы,
// поэтому состав копии тоже имеет канонический вид.
import { groupSections } from '../sections'
import { BlockError, normalizeBlock } from './canonical'
import { sectionLevel } from './registry'
import type { Block, CopyBlock, OwnBlock, OwnMeta } from './types'

/** Позиция сразу за последним потомком раздела */
function sectionEnd(list: CopyBlock[], sectionId: string): number {
  const start = list.findIndex((b) => b.id === sectionId)
  if (start < 0) return -1
  const { sections, sectionOf } = groupSections(list)
  const parents = new Map(sections.map((s) => [s.id, s.parentId]))
  const inside = (b: CopyBlock) => {
    for (let s = b.type === 'section' ? parents.get(b.id) : sectionOf.get(b.id); s; s = parents.get(s)) if (s === sectionId) return true
    return false
  }
  let end = start + 1
  while (end < list.length && inside(list[end]!)) end++
  return end
}

/**
 * Полный состав копии: мастер-блоки в порядке мастера, собственные блоки — после своих якорей.
 * Если блок-якорь исчез, собственный блок встаёт в конец своего раздела, а если нет и раздела — в конец тетради.
 */
export function materialize(master: Block[], own: OwnBlock[]): CopyBlock[] {
  const list: CopyBlock[] = [...master]
  for (const { after, in: section, ...block } of own) {
    let at = after === null ? 0 : list.findIndex((b) => b.id === after) + 1
    if (after !== null && at === 0) at = section ? sectionEnd(list, section) : -1
    list.splice(at < 0 ? list.length : at, 0, block)
  }
  return list
}

/** Собственные блоки копии с якорями, выведенными из их места в полном списке */
export function anchorsFrom(list: CopyBlock[]): OwnBlock[] {
  const { sections, sectionOf } = groupSections(list)
  const parents = new Map(sections.map((s) => [s.id, s.parentId]))
  return list.flatMap((b, i) => {
    if (!b.own) return []
    const container = b.type === 'section' ? parents.get(b.id) : sectionOf.get(b.id)
    return [{ id: b.id, type: b.type, title: b.title, content: b.content, own: b.own, after: list[i - 1]?.id ?? null, in: container ?? null }]
  })
}

/** Следующий свободный номер в серии «Л» или «С» */
export function nextOwnNumber(blocks: { own?: OwnMeta }[], kind: OwnMeta['kind']): number {
  return blocks.reduce((max, b) => (b.own?.kind === kind ? Math.max(max, b.own.n) : max), 0) + 1
}

function normalizeOwn(raw: unknown): OwnMeta {
  const o = raw as Record<string, unknown> | null
  if (!o || (o.kind !== 'personal' && o.kind !== 'old') || !Number.isInteger(o.n) || (o.n as number) < 1) throw new BlockError('Неверный собственный блок')
  const own: OwnMeta = { kind: o.kind, n: o.n as number }
  if (typeof o.of === 'string') own.of = o.of
  return own
}

/**
 * Полный состав копии в каноническом виде. Мастер-блоки берутся из мастера как есть (их в копии
 * менять нельзя), собственные — нормализуются. Порядок мастер-блоков обязан совпадать с мастером.
 */
export function normalizeCopyBlocks(raw: unknown, master: Block[]): CopyBlock[] {
  if (!Array.isArray(raw)) throw new BlockError('Ожидается список блоков')
  const masterById = new Map(master.map((b) => [b.id, b]))
  const seen = new Set<string>()
  const numbers = new Set<string>()
  const order: string[] = []
  let ownLevel = 0
  const list = raw.map((item): CopyBlock => {
    const id = (item as { id?: unknown } | null)?.id
    if (typeof id !== 'string' || seen.has(id)) throw new BlockError('Неверный блок')
    seen.add(id)
    const source = masterById.get(id)
    if (source) {
      order.push(id)
      ownLevel = 0
      return source
    }
    const own = normalizeOwn((item as { own?: unknown }).own)
    if (numbers.has(`${own.kind}${own.n}`)) throw new BlockError('Повторяющийся номер собственного блока')
    numbers.add(`${own.kind}${own.n}`)
    const block: CopyBlock = { ...normalizeBlock(item), own }
    if (block.type === 'section') {
      // Личный раздел не глубже предыдущего личного более чем на уровень
      ownLevel = ownLevel ? Math.min(ownLevel + 1, sectionLevel(block)) : sectionLevel(block)
      block.content = { level: ownLevel }
    }
    return block
  })
  if (order.length !== master.length || order.some((id, i) => id !== master[i]!.id)) throw new BlockError('Состав мастер-тетради изменился')
  return list
}
