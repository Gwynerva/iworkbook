// Плоский текст содержимого блоков — для поиска по тетради. Правильные ответы сюда не попадают.
// Здесь же — общий разбор текста из присланных данных и HTML-сущностей.
import type { Doc } from './exercise'

/** Строка из присланных данных; не строка — пустая строка */
export const asString = (v: unknown) => (typeof v === 'string' ? v : '')
/** Многострочный текст из присланных данных: переносы строк приводятся к \n */
export const asLines = (v: unknown) => asString(v).replace(/\r\n?/g, '\n')

const ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", laquo: '«', raquo: '»', mdash: '—', ndash: '–', hellip: '…' }

/** Раскрыть HTML-сущности; неизвестные и неверные остаются как есть — так их показывает и браузер */
export function decodeEntities(text: string) {
  return text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e: string) => {
    if (e[0] !== '#') {
      const name = e.toLowerCase()
      return Object.hasOwn(ENTITIES, name) ? ENTITIES[name]! : m
    }
    const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1))
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m
  })
}

/** HTML теории → текст для поиска: блочные теги и <br> становятся пробелами, сущности раскрываются */
export function htmlText(html: string) {
  return decodeEntities(html.replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]*>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim()
}

/** Граница абзаца разделяет слова, смена начертания внутри слова — нет. */
export function writingText(html: string) {
  return decodeEntities(html.replace(/<(?:br\b|\/(?:p|h[23]|li|blockquote)\b)[^>]*>/gi, ' ').replace(/<[^>]*>/g, '')).trim()
}

/** Видимый текст упражнения: слова, части скобок, карточки, столбцы, условие. Ответов здесь нет. */
export function docText(doc: Doc | undefined) {
  if (!doc) return ''
  const out: string[] = []
  let line = ''
  for (const t of doc.tokens) {
    if (t.k === 'text' || t.k === 'word') line += t.text
    else if (t.k === 'bracket') line += `(${t.parts[0]})${t.parts[1]}`
    else if (t.k === 'gap') line += '_'
    else if (t.k === 'space' || t.k === 'br') line += ' '
  }
  out.push(line)
  if (doc.initialHtml) out.push(writingText(doc.initialHtml))
  for (const row of doc.rows ?? []) for (const cell of row) out.push(cell.text)
  if (doc.prompt) out.push(doc.prompt)
  for (const c of doc.columns ?? []) out.push(c)
  for (const c of doc.cards ?? []) out.push(c.text)
  for (const p of doc.pairs ?? []) out.push(p.front, p.back ?? '')
  for (const m of [...(doc.match?.left ?? []), ...(doc.match?.right ?? [])]) out.push(m.text ?? '')
  return out.join(' ').replace(/\s+/g, ' ').trim()
}
