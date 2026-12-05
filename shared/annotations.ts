// Пометки маркером. У каждого блока есть «размечаемый текст» — цепочка позиций, и пометки хранятся
// как закрашенные отрезки этих позиций:
//   теория — символы видимого текста (shared/theory.ts);
//   упражнение в тексте (с токенами) — символы текста и слов, а пробел, перенос строки и каждое
//     поле ответа занимают по одной позиции;
//   остальные упражнения — символы текстовых полей, идущих подряд (exerciseFields).
import { theoryText } from './theory'
import type { Doc, Token } from './exercise'
import type { HighlightColor, HighlightRange } from './types'

/** Текстовые поля упражнения без токенов и их место в размечаемом тексте */
export function exerciseFields(doc: Doc) {
  const fields: { id: string; text: string; offset: number }[] = []
  let offset = doc.tokens.reduce((n,t) => n + tokenLength(t), 0)
  const add = (id: string, text: string) => { fields.push({ id, text, offset }); offset += text.length }
  if (doc.prompt) add('prompt', doc.prompt)
  doc.columns?.forEach((text, i) => add(`column:${i}`, text))
  doc.cards?.forEach((c) => add(`card:${c.key}`, c.text))
  doc.pairs?.forEach((p) => { add(`front:${p.key}`, p.front); if (p.back) add(`back:${p.key}`, p.back) })
  doc.match?.left.forEach((m) => { if (m.text) add(`match:${m.id}`, m.text) })
  doc.match?.right.forEach((m) => { if (m.text) add(`match:${m.id}`, m.text) })
  if (doc.initialHtml) add('initial', theoryText(doc.initialHtml))
  for (const row of doc.rows ?? []) for (const cell of row) if (cell.text.trim()) add(cell.id, cell.text)
  if (doc.sample) add('sample', doc.sample)
  if (doc.instruction) add('instruction', doc.instruction)
  return fields
}

function tokenLength(t: Token) {
  return t.k === 'text' || t.k === 'word' ? t.text.length : 1
}

/** Позиция начала каждого токена; последним элементом — общая длина */
export function tokenStarts(doc: Doc): number[] {
  const starts = [0]
  for (const t of doc.tokens) starts.push(starts.at(-1)! + tokenLength(t))
  return starts
}

export function annotationLength(doc: Doc) {
  const last = exerciseFields(doc).at(-1)
  return last ? last.offset + last.text.length : tokenStarts(doc).at(-1)!
}

/** Закрасить отрезок [from, to) цветом или стереть (color = null). Отрезки не пересекаются и идут по порядку */
export function applyHighlight(ranges: readonly HighlightRange[], from: number, to: number, color: HighlightColor | null): HighlightRange[] {
  const out: HighlightRange[] = []
  for (const [a, b, c] of ranges) {
    if (a < from) out.push([a, Math.min(b, from), c])
    if (b > to) out.push([Math.max(a, to), b, c])
  }
  if (color && to > from) out.push([from, to, color])
  out.sort((x, y) => x[0] - y[0])
  const merged: HighlightRange[] = []
  for (const r of out) {
    const last = merged.at(-1)
    if (last && last[1] === r[0] && last[2] === r[2]) last[1] = r[1]
    else merged.push([...r])
  }
  return merged
}

/** Весь ли отрезок уже закрашен этим цветом — тогда повторное выделение снимает пометку */
export function isHighlighted(ranges: readonly HighlightRange[], from: number, to: number, color: string): boolean {
  let at = from
  for (const [a, b, c] of ranges) {
    if (b <= at || c !== color) continue
    if (a > at) return false
    at = b
    if (at >= to) return true
  }
  return at >= to
}

/** Те же пометки по кусочкам текста [start, start + length): для отрисовки одного текстового узла */
export function highlightPieces(ranges: readonly HighlightRange[], start: number, length: number): { from: number; to: number; color?: HighlightColor }[] {
  const end = start + length
  const pieces: { from: number; to: number; color?: HighlightColor }[] = []
  let at = start
  for (const [a, b, c] of ranges) {
    if (b <= at) continue
    if (a >= end) break
    if (a > at) pieces.push({ from: at, to: a })
    const to = Math.min(b, end)
    pieces.push({ from: Math.max(a, at), to, color: c })
    at = to
  }
  if (at < end) pieces.push({ from: at, to: end })
  return pieces
}
