// Канонический вид блоков и тетрадей. Два документа считаются одинаковыми тогда и только тогда,
// когда совпадает их каноническая запись: порядок ключей, «пустые» поля и лишние свойства на
// сравнение не влияют. На этом держится правило «вернулись к прежнему состоянию — правок нет».
import { blockDefinition, isBlockType, sectionLevel } from './registry'
import type { Block } from './types'
import { BlockError } from './error'

/** Ошибка формы данных: сервер отвечает на неё 400, импорт — сообщением о негодном файле */
export { BlockError }

/** JSON с отсортированными ключами; undefined-поля опускаются */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map((v) => canonical(v ?? null)).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).filter(([, v]) => v !== undefined)
    entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(',')}}`
  }
  return JSON.stringify(value ?? null)
}

const ID = /^[\w.:-]{1,80}$/

/** Один блок в каноническом виде */
export function normalizeBlock(raw: unknown): Block {
  const b = raw as Record<string, unknown> | null
  if (!b || typeof b !== 'object' || typeof b.id !== 'string' || !ID.test(b.id) || !isBlockType(b.type)) throw new BlockError('Неверный блок')
  const content = b.content && typeof b.content === 'object' ? { ...(b.content as Record<string, unknown>) } : {}
  return { id: b.id, type: b.type, title: typeof b.title === 'string' ? b.title : '', content: blockDefinition(b.type).normalize(content) }
}

/** Список блоков тетради в каноническом виде: уникальные id, раздел не глубже предыдущего более чем на уровень */
export function normalizeBlocks(raw: unknown): Block[] {
  if (!Array.isArray(raw)) throw new BlockError('Ожидается список блоков')
  const seen = new Set<string>()
  let previous = 0
  return raw.map((item) => {
    const block = normalizeBlock(item)
    if (seen.has(block.id)) throw new BlockError('Повторяющийся блок')
    seen.add(block.id)
    if (block.type === 'section') {
      previous = Math.min(previous + 1, sectionLevel(block))
      block.content = { level: previous }
    }
    return block
  })
}

/** Совпадает ли содержимое двух блоков (тип и content). Заголовок и место в тетради не учитываются */
export function sameContent(a: Pick<Block, 'type' | 'content'>, b: Pick<Block, 'type' | 'content'>): boolean {
  return a.type === b.type && canonical(a.content) === canonical(b.content)
}
