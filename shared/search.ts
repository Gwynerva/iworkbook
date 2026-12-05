// Поиск по тетради для оглавления: номер, тип, название и любые слова из содержимого блока.
// Правильные ответы в индекс не попадают — поиск не должен подсказывать ученику.
import { blockDefinition, BLOCK_LABELS } from './blocks/registry'
import type { Block, BlockType } from './blocks/types'
import { docText, htmlText } from './text'
import type { ViewBlock } from './types'

export interface SearchDoc {
  id: string
  code?: string
  type: BlockType
  typeLabel: string
  title: string
  /** Плоский текст содержимого блока */
  text: string
}

export interface SnippetPart { text: string; hit: boolean }
export interface SearchResult {
  id: string
  code?: string
  title: string
  typeLabel: string
  /** Где совпало «лучше всего» */
  where: 'code' | 'title' | 'type' | 'text'
  /** Фрагмент текста вокруг совпадения, если совпало в содержимом */
  snippet?: SnippetPart[]
}

function make(b: { id: string; code?: string; type: BlockType; title: string }, parts: (string | undefined)[]): SearchDoc {
  return { id: b.id, code: b.code, type: b.type, typeLabel: BLOCK_LABELS[b.type], title: b.title || '', text: parts.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim() }
}

/** Блок, каким его видит ученик (или учитель в его тетради): текст берётся из того, что пришло в браузер */
export function fromViewBlock(b: ViewBlock): SearchDoc {
  return make(b, [b.html && htmlText(b.html), b.label, b.fileName, b.sample, b.instruction, docText(b.doc)])
}

/** Блок редактора; code — номер из blockNumbers */
export function fromBlock(b: Block, code?: string): SearchDoc {
  return make({ ...b, code }, [blockDefinition(b.type).text(b.content)])
}

// ---------- сам поиск ----------

// Латиница, похожая на кириллицу: номер «У.1.2» часто набирают в английской раскладке
const LOOKALIKE: Record<string, string> = { y: 'у', t: 'т', e: 'е', o: 'о', a: 'а', p: 'р', c: 'с', x: 'х', k: 'к', m: 'м', h: 'н', b: 'в' }
/** Нижний регистр, ё → е, пробелы схлопнуты */
export function normalize(s: string) { return s.toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/\s+/g, ' ').trim() }
function normalizeCode(s: string) { return normalize(s).replace(/[a-z]/g, (ch) => LOOKALIKE[ch] ?? ch).replace(/\s/g, '') }
/** Номер блока? «у.2», «т1.1», «2.1», «y.2.1», «235», «у235» */
const CODE_LIKE = /^[a-zа-я]?\.?\d+(\.\d+)*\.?$/i

interface Code { letter: string; parts: string[] }
/** «У.2.3.5» → { letter: 'у', parts: ['2','3','5'] }; «2» (раздел) → { letter: '', parts: ['2'] } */
function parseCode(s: string): Code {
  const c = normalizeCode(s).replace(/\.$/, '')
  const m = c.match(/^([а-я])?\.?(.*)$/)!
  return { letter: m[1] ?? '', parts: m[2] ? m[2].split('.') : [] }
}
/**
 * Совпадение номера: 'exact', 'prefix' (блок внутри раздела) или null.
 * Буква в запросе необязательна («2.3.5» = «У.2.3.5»), а точки можно не ставить: «235» = «2.3.5», «513» = «5.13».
 * Если слитные цифры подходят к нескольким номерам («235» — и 2.3.5, и 23.5), находятся все: выбирает человек.
 * Одна цифра без точек — это номер раздела, а не слитная запись.
 */
function matchCode(query: Code, code: Code): 'exact' | 'prefix' | null {
  if (!code.parts.length || (query.letter && query.letter !== code.letter)) return null
  const q = query.parts, c = code.parts
  const dotted = q.length <= c.length && q.every((p, i) => p === c[i])
  if (dotted) return q.length === c.length ? 'exact' : 'prefix'
  if (q.length === 1 && q[0]!.length >= 2) {
    const digits = c.join(''), want = q[0]!
    if (digits === want) return 'exact'
    if (digits.startsWith(want)) return 'prefix'
  }
  return null
}

const RANK = { code: 0, codePrefix: 1, title: 2, type: 3, text: 4 } as const

function snippet(text: string, words: string[], radius = 34): SnippetPart[] | undefined {
  const low = normalize(text)
  // normalize не меняет длину строки (ё→е, нижний регистр), кроме схлопывания пробелов — текст индекса уже схлопнут
  let at = -1, len = 0
  for (const w of words) { const i = low.indexOf(w); if (i >= 0 && (at < 0 || i < at)) { at = i; len = w.length } }
  if (at < 0) return undefined
  let from = Math.max(0, at - radius), to = Math.min(text.length, at + len + radius * 1.4)
  if (from > 0) { const sp = text.indexOf(' ', from); if (sp >= 0 && sp < at) from = sp + 1 }
  if (to < text.length) { const sp = text.lastIndexOf(' ', to); if (sp > at + len) to = sp }
  const piece = text.slice(from, to), lowPiece = low.slice(from, to)
  // Отмечаем все вхождения всех слов в этом фрагменте
  const marks = new Array(piece.length).fill(false)
  for (const w of words) for (let i = lowPiece.indexOf(w); i >= 0; i = lowPiece.indexOf(w, i + 1)) for (let j = i; j < i + w.length; j++) marks[j] = true
  const parts: SnippetPart[] = []
  if (from > 0) parts.push({ text: '…', hit: false })
  for (let i = 0; i < piece.length;) {
    let j = i
    while (j < piece.length && marks[j] === marks[i]) j++
    parts.push({ text: piece.slice(i, j), hit: marks[i] })
    i = j
  }
  if (to < text.length) parts.push({ text: '…', hit: false })
  return parts
}

/** Все слова запроса должны найтись (в любом из полей). Сначала номера, потом названия, тип, содержимое. */
export function searchBlocks(docs: SearchDoc[], query: string, limit = 30): SearchResult[] {
  const q = normalize(query)
  if (!q) return []
  const words = q.split(' ')
  const codeQuery = CODE_LIKE.test(q) ? parseCode(q) : null
  const found: { r: SearchResult; rank: number; order: number }[] = []
  docs.forEach((d, order) => {
    const code = d.code ? normalizeCode(d.code) : ''
    const title = normalize(d.title), type = normalize(d.typeLabel), text = normalize(d.text)
    let rank: number
    let where: SearchResult['where']
    const byCode = codeQuery && d.code ? matchCode(codeQuery, parseCode(d.code)) : null
    if (byCode === 'exact') { rank = RANK.code; where = 'code' }
    else if (byCode === 'prefix') { rank = RANK.codePrefix; where = 'code' }
    else {
      const fields = [code, title, type, text]
      if (!words.every((w) => fields.some((f) => f.includes(w)))) return
      where = words.some((w) => title.includes(w)) ? 'title' : words.every((w) => type.includes(w) || code.includes(w)) ? 'type' : words.some((w) => text.includes(w)) ? 'text' : 'type'
      rank = RANK[where]
    }
    const r: SearchResult = { id: d.id, code: d.code, title: d.title, typeLabel: d.typeLabel, where }
    if (where !== 'code' && where !== 'type') r.snippet = snippet(d.text, words.filter((w) => text.includes(w)))
    found.push({ r, rank, order })
  })
  return found.sort((a, b) => a.rank - b.rank || a.order - b.order).slice(0, limit).map((f) => f.r)
}
