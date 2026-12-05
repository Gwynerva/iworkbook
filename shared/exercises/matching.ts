// «Соответствие»: два столбца с текстом или картинками; ученик соединяет каждый элемент слева
// с его парой справа. Учитель задаёт пары, правый столбец ученику показывается перемешанным.
import type { MatchingContent, MatchItem } from '../blocks/types'
import { asLines, asString } from '../text'
import { defineExercise, shuffled, type ExerciseKey, type MatchSide } from './model'

function item(raw: unknown): MatchItem {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>
  const text = asLines(r.text), fileId = asString(r.fileId)
  return { ...(text.trim() ? { text } : {}), ...(fileId ? { fileId } : {}) }
}
const filled = (i: MatchItem | undefined) => !!(i?.text?.trim() || i?.fileId)
const eachItem = (c: MatchingContent) => (c.pairs ?? []).flatMap((p) => [p.left, p.right])

export const matching = defineExercise<MatchingContent>({
  label: 'Соответствие',
  defaultTitle: 'Установите соответствие',
  scoreWord: 'пар',
  normalize(c, raw) {
    const pairs = (Array.isArray(raw.pairs) ? raw.pairs : [])
      .map((p: unknown) => ({ left: item((p as { left?: unknown } | null)?.left), right: item((p as { right?: unknown } | null)?.right) }))
      .filter((p) => filled(p.left) || filled(p.right))
    return { ...c, ...(pairs.length ? { pairs } : {}) }
  },
  parse(content) {
    const left: MatchSide[] = []
    const right: MatchSide[] = []
    const key: ExerciseKey = {}
    const errors: string[] = []
    ;(content.pairs ?? []).forEach((p, n) => {
      if (!filled(p.left) && !filled(p.right)) return
      if (!filled(p.left) || !filled(p.right)) {
        errors.push(`Пара ${n + 1}: заполните обе стороны`)
        return
      }
      const i = left.length
      left.push({ id: `m${i}`, ...p.left })
      right.push({ id: `r${i}`, ...p.right })
      key[`m${i}`] = `r${i}`
    })
    let mixed = shuffled(right, JSON.stringify(content.pairs ?? []))
    // Случайный порядок может совпасть с исходным — тогда пары стояли бы друг напротив друга
    if (mixed.length > 1 && mixed.every((r, i) => r === right[i])) mixed = [...mixed.slice(1), mixed[0]!]
    return { doc: { tokens: [], keys: left.map((l) => l.id), match: { left, right: mixed } }, key, errors }
  },
  validAnswer: (value) => typeof value === 'string' && /^r\d{1,3}$/.test(value),
  expectedText(expected, doc) {
    const side = doc.match?.right.find((r) => r.id === expected)
    return side?.text?.trim() || (side ? 'картинка' : undefined)
  },
  fileIds: (c) => [...new Set(eachItem(c).flatMap((i) => (i.fileId ? [i.fileId] : [])))],
  mapFiles: (c, map) => {
    const re = (i: MatchItem): MatchItem => (i.fileId ? { ...i, fileId: map(i.fileId) } : i)
    return c.pairs ? { ...c, pairs: c.pairs.map((p) => ({ left: re(p.left), right: re(p.right) })) } : c
  },
})
