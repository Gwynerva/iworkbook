import { codeLetter, sectionLevel } from './blocks/registry'
import type { BlockType, OwnMeta } from './blocks/types'

export interface SectionInfo {
  id: string
  title: string
  level: number
  parentId: string | null
  rootId: string
  blockIds: string[]
}

/** Блок, как его видит разбор структуры: мастер-блок, собственный блок копии или блок для браузера */
export interface StructureBlock {
  id: string
  type: string
  title: string
  /** Глубина раздела у блока для браузера; у хранимых блоков она лежит в content.level */
  level?: number
  content?: unknown
  own?: OwnMeta
}

/**
 * Разделы хранятся линейно; уровень 1–3 задаёт вложенность.
 * Собственные блоки копии (own) не меняют структуру мастер-тетради: личный раздел содержит только
 * идущие сразу за ним собственные блоки, а следующий мастер-блок возвращается в свой мастер-раздел.
 */
export function groupSections<B extends StructureBlock>(blocks: B[]) {
  const sections: SectionInfo[] = []
  const byId = new Map<string, SectionInfo>()
  const sectionOf = new Map<string, string | null>()
  const master: SectionInfo[] = []
  const own: SectionInfo[] = []
  for (const b of blocks) {
    if (!b.own) own.length = 0
    if (b.type === 'section') {
      const level = sectionLevel(b)
      const stack = b.own ? own : master
      while (stack.length && stack.at(-1)!.level >= level) stack.pop()
      const parent = stack.at(-1) ?? (b.own ? master.findLast((s) => s.level < level) : undefined) ?? null
      const section: SectionInfo = { id: b.id, title: b.title, level, parentId: parent?.id ?? null, rootId: parent?.rootId ?? b.id, blockIds: [] }
      sections.push(section)
      byId.set(b.id, section)
      stack.push(section)
      sectionOf.set(b.id, section.id)
    } else {
      const parent = own.at(-1) ?? master.at(-1) ?? null
      sectionOf.set(b.id, parent?.id ?? null)
      for (let s = parent; s; s = s.parentId ? byId.get(s.parentId)! : null) s.blockIds.push(b.id)
    }
  }
  return { sections, sectionOf }
}

/**
 * Номера блоков. Мастер-блоки нумеруются так, будто собственных блоков копии нет, поэтому их номера
 * одинаковы у всех учеников: разделы «1», «1.2», теория и ссылки «Т.1.2.3», упражнения «У.1.2.3».
 * Собственный блок копии получает вместо порядкового номера постоянный постфикс: «Л<n>» — личный,
 * «С<n>» — прежняя версия: «У.1.2.Л3», «У.1.2.С1», личный раздел «1.Л4» и блоки в нём «У.1.Л4.Л5».
 */
export function blockNumbers<B extends StructureBlock>(blocks: B[]) {
  const result = new Map<string, string>()
  const stack: { level: number; path: number[]; children: number }[] = []
  const counts = new Map<string, number>()
  let roots = 0
  for (const b of blocks) {
    if (b.own) continue
    if (b.type === 'section') {
      const level = sectionLevel(b)
      while (stack.length && stack.at(-1)!.level >= level) stack.pop()
      const parent = stack.at(-1)
      const path = parent ? [...parent.path, ++parent.children] : [++roots]
      stack.push({ level, path, children: 0 })
      result.set(b.id, path.join('.'))
      continue
    }
    const path = stack.at(-1)?.path.join('.') || ''
    const letter = codeLetter(b.type as BlockType)
    const series = `${letter}.${path}`
    const n = (counts.get(series) || 0) + 1
    counts.set(series, n)
    result.set(b.id, `${letter}.${path ? path + '.' : ''}${n}`)
  }
  // Собственные блоки идут после своих контейнеров, поэтому номер раздела к этому моменту уже известен
  const grouped = groupSections(blocks)
  const parents = new Map(grouped.sections.map((s) => [s.id, s.parentId]))
  for (const b of blocks) {
    if (!b.own) continue
    const parent = b.type === 'section' ? parents.get(b.id) : grouped.sectionOf.get(b.id)
    const path = parent ? result.get(parent) : ''
    const letter = codeLetter(b.type as BlockType)
    result.set(b.id, [letter, path, ownTag(b.own)].filter(Boolean).join('.'))
  }
  return result
}

/** Постфикс собственного блока копии: «Л3» — личный, «С1» — прежняя версия */
function ownTag(own: OwnMeta) {
  return `${own.kind === 'personal' ? 'Л' : 'С'}${own.n}`
}

/** Ширина колонки оглавления и зазор до содержимого, px */
export const TOC_WIDTH = 272
export const TOC_GAP = 24
/** Оглавление встаёт сбоку, только если содержимому остаётся не меньше minContent px; иначе — кнопка с выдвижной панелью. */
export function tocMode(width: number, minContent: number): 'side' | 'fab' {
  return width >= TOC_WIDTH + TOC_GAP + minContent ? 'side' : 'fab'
}
