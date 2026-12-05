// Общее для упражнений со списком «слово — перевод»: «Флеш-карточки» и «Диктант».
import type { ExerciseBase, PairsContent } from '../blocks/types'

export interface Pair {
  /** Что показывают ученику и что на обороте (с учётом reverse) */
  front: string
  back: string
}

/** Строки «слово — перевод» (разделитель: тире, табуляция или «=») */
export function parsePairs(content: PairsContent): { pairs: Pair[]; errors: string[] } {
  const pairs: Pair[] = []
  const errors: string[] = []
  for (const line of content.text.split(/\r?\n/)) {
    if (!line.trim()) continue
    const m = line.match(/^(.+?)(?:\s+[—–-]\s+|\t+|\s*=\s*)(.+)$/)
    if (!m) {
      errors.push(`«${line.trim()}»: разделите слово и перевод тире с пробелами: «слово — перевод»`)
      continue
    }
    const [word, translation] = [m[1]!.trim(), m[2]!.trim()]
    pairs.push(content.reverse ? { front: translation, back: word } : { front: word, back: translation })
  }
  return { pairs, errors }
}

/** reverse: показывать перевод, спрашивать слово */
export function normalizePairs(c: ExerciseBase, raw: Record<string, unknown>): PairsContent {
  return raw.reverse === true ? { ...c, reverse: true } : c
}
