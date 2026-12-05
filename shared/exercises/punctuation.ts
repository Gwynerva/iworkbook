// Знаки препинания: обычный текст с правильно расставленными знаками. Выбранные учителем знаки
// (marks) убираются из текста, и ученик ставит их в промежутки между словами. Остальная пунктуация
// остаётся частью текста. В одном месте может стоять несколько знаков подряд: «»,» или «, —».
import type { PunctuationContent } from '../blocks/types'
import { Builder, defineExercise, type Parsed } from './model'

/** Знаки, которые можно дать ученику на расстановку */
export const PUNCT_MARKS = [',', '—', ':', ';', '.', '!', '?', '«', '»', '(', ')']
const KNOWN = new Set(PUNCT_MARKS)
/** Знаки, которые стоят перед словом, а не после него */
const OPENERS = '«('
const DEFAULT_MARKS = [',']

/** Знаки упражнения: выбранные учителем или одна запятая */
export function punctuationMarks(content: { marks?: unknown }): string[] {
  const raw = content.marks
  const chosen = Array.isArray(raw) ? PUNCT_MARKS.filter((m) => raw.includes(m)) : []
  return chosen.length ? chosen : DEFAULT_MARKS
}

/** Знаки места: что прижато к слову слева и что относится к следующему слову */
export function slotSides(value: unknown): { left: string; right: string } {
  const s = typeof value === 'string' ? value : ''
  let cut = s.length
  while (cut > 0 && OPENERS.includes(s[cut - 1]!)) cut--
  return { left: s.slice(0, cut).replaceAll('—', ' —'), right: s.slice(cut) }
}

function parse(content: PunctuationContent): Parsed {
  const marks = punctuationMarks(content)
  const own = new Set(marks)
  // Тире и открывающие знаки бывают и в начале строки — там нужно своё место
  const leading = marks.some((m) => m === '—' || OPENERS.includes(m))
  const b = new Builder()
  const key: Record<string, string> = {}
  let words = 0
  let starts = 0
  /** Последнее место в текущей строке: к нему относятся знаки перед следующим словом */
  let last: string | null = null
  /** После знака в начале строки («— Привет») пробел в тексте не нужен: его рисует само место */
  let eatSpace = false
  const attach = (signs: string) => {
    if (!signs) return true
    if (!last) return false
    key[last] = (key[last] ?? '') + signs
    return true
  }
  b.text(content.text, (run) => {
    if (eatSpace && b.tokens.at(-1)?.k === 'space') b.tokens.pop()
    eatSpace = false
    if (!b.tokens.length || b.tokens.at(-1)!.k === 'br') {
      last = null
      if (leading) {
        last = `p${starts++}`
        b.item({ k: 'slot', key: last })
      }
    }
    const chars = [...run]
    // Отдельно стоящий знак (тире между словами) уходит в предыдущее место вместе со своим пробелом
    if (chars.every((c) => own.has(c)) && last) {
      if (b.tokens.at(-1)?.k === 'space') b.tokens.pop()
      attach(run)
      eatSpace = last[0] === 'p'
      return
    }
    let i = 0
    let lead = ''
    while (last && i < chars.length && own.has(chars[i]!) && (chars[i] === '—' || OPENERS.includes(chars[i]!))) lead += chars[i++]
    attach(lead)
    // Знаки в конце слова: чужие остаются в тексте, свои становятся ответом
    let j = chars.length
    while (j > i && KNOWN.has(chars[j - 1]!)) j--
    while (j < chars.length && !own.has(chars[j]!)) j++
    const word = chars.slice(i, j).join('')
    const tail = chars.slice(j)
    if (!word) {
      if (!attach(tail.join(''))) b.push({ k: 'text', text: run })
      return
    }
    b.push({ k: 'text', text: word })
    last = `s${words++}`
    const signs = tail.filter((c) => own.has(c)).join('')
    if (signs) key[last] = signs
    b.item({ k: 'slot', key: last })
    const rest = tail.filter((c) => !own.has(c)).join('')
    if (rest) b.push({ k: 'text', text: rest })
  })
  const disabled = new Set(content.disabledSlots ?? [])
  const doc = b.doc()
  doc.marks = marks
  doc.numbered = !!content.numbered
  doc.disabledSlots = [...disabled]
  doc.tokens = doc.tokens.filter((t) => t.k !== 'slot' || !disabled.has(t.key))
  doc.tokens.forEach((token, index) => { token.i = index })
  doc.keys = doc.keys.filter((k) => !disabled.has(k))
  for (const k of disabled) delete key[k]
  return { doc, key, errors: [] }
}

/** Номер места в тексте: у мест в начале строки номера нет */
export function slotNumber(key: string): number | undefined {
  return key[0] === 's' ? Number(key.slice(1)) + 1 : undefined
}

export const punctuation = defineExercise<PunctuationContent>({
  label: 'Знаки препинания',
  defaultTitle: 'Расставьте знаки препинания',
  normalize(c, raw) {
    const out: PunctuationContent = c
    const marks = punctuationMarks(raw)
    if (marks.join() !== DEFAULT_MARKS.join()) out.marks = marks
    if (raw.numbered === true) out.numbered = true
    if (Array.isArray(raw.disabledSlots)) {
      // Отключённые места хранятся, только пока такие места есть в тексте
      const known = parse({ text: c.text, marks }).doc.keys
      const slots = known.filter((k) => (raw.disabledSlots as unknown[]).includes(k))
      if (slots.length) out.disabledSlots = slots
    }
    return out
  },
  parse,
  validAnswer: (value) => typeof value === 'string' && value.length > 0 && value.length <= 6 && [...value].every((c) => KNOWN.has(c)),
  expectedText: (expected) => [...String(expected)].join(' '),
  nothingText: 'знак не нужен',
})
