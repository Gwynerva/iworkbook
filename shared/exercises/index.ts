// Реестр видов упражнений и общий код, который работает с любым видом через его модуль.
// Чтобы добавить новый вид упражнения: файл-модуль в этой папке (см. ExerciseModule в model.ts),
// строка в EXERCISES, форма содержимого в ContentMap (shared/blocks/types.ts) и клиентский модуль
// в app/exercises. Проверка, подсчёт, сохранение, поиск, печать и ДЗ подхватят его сами.
import type { ContentMap, ExerciseBase, ExerciseContent } from '../blocks/types'
import { brackets } from './brackets'
import { cards } from './cards'
import { dictation } from './dictation'
import { stress } from './stress'
import { editing, fillTable } from './writing'
import { essay } from './essay'
import { gaps } from './gaps'
import { marks } from './marks'
import { members } from './members'
import { type Doc, type ExerciseKey, type ExerciseModule, type Parsed, type Score, type Verdict } from './model'
import { matching } from './matching'
import { punctuation } from './punctuation'
import { table } from './table'

export const EXERCISES = {
  gaps,
  brackets,
  punctuation,
  members,
  marks,
  table,
  matching,
  essay,
  stress,
  editing,
  fillTable,
  cards,
  dictation,
} satisfies ExerciseModules

/** Каждому виду упражнения из ContentMap — модуль с его формой содержимого */
type ExerciseModules = { [T in keyof ContentMap as ContentMap[T] extends ExerciseBase ? T : never]: ContentMap[T] extends ExerciseBase ? ExerciseModule<ContentMap[T]> : never }

export type ExerciseType = keyof typeof EXERCISES
/** Виды упражнений в порядке показа в списке «добавить блок» */
export const EXERCISE_TYPES = Object.keys(EXERCISES) as ExerciseType[]

export function isExercise(type: string): type is ExerciseType {
  return Object.hasOwn(EXERCISES, type)
}

export function exerciseModule(type: ExerciseType): ExerciseModule<ExerciseContent> {
  return EXERCISES[type] as ExerciseModule<ExerciseContent>
}

/** Содержимое упражнения, каким его передают на разбор: текста может ещё не быть */
export type ExerciseSource = Partial<ExerciseContent>

export function parseExercise(type: ExerciseType, source: ExerciseSource): Parsed {
  const parsed = exerciseModule(type).parse({ ...source, text: source.text ?? '' })
  if (source.instruction) parsed.doc.instruction = source.instruction
  if (source.sample) parsed.doc.sample = source.sample
  return parsed
}

export function isValidAnswer(type: ExerciseType, value: unknown): boolean {
  return exerciseModule(type).validAnswer(value)
}

/** Нужна ли проверка учителем по существу (нет ключа ответов) */
export function isUnchecked(type: ExerciseType) {
  return !!exerciseModule(type).unchecked
}

function isCorrect(module: ExerciseModule<ExerciseContent>, expected: unknown, answer: unknown) {
  return module.correct ? module.correct(expected, answer) : expected === answer
}

/**
 * Вердикты по элементам. Отвеченные элементы проверяются всегда.
 * reveal — дополнительно отмечаются пустые места, где ответ нужен: незаполненные
 * пропуски, недостающие запятые, неотмеченные члены предложения.
 */
export function evaluate(type: ExerciseType, doc: Doc, key: ExerciseKey, answers: Record<string, unknown>, reveal: boolean) {
  const module = exerciseModule(type)
  const verdicts: Record<string, Verdict> = {}
  if (module.unchecked) return verdicts
  for (const k of doc.keys) {
    const a = answers[k]
    const e = key[k]
    if (a !== undefined && a !== null) verdicts[k] = isCorrect(module, e, a) ? 'ok' : 'bad'
    else if (reveal && e !== undefined) verdicts[k] = 'empty'
  }
  return verdicts
}

/** Правильное значение для элемента (для подсказки «как надо») */
export function expectedValue(type: ExerciseType, key: ExerciseKey, k: string): unknown {
  const module = exerciseModule(type)
  return module.expected ? module.expected(key[k]) : (key[k] ?? null)
}

/** Правильный ответ поля человеческими словами — для подсказки в попапе проверки */
export function expectedText(type: ExerciseType, doc: Doc, expected: Record<string, unknown> | undefined, key: string): string | undefined {
  if (!expected || !(key in expected)) return undefined
  const module = exerciseModule(type), e = expected[key]
  if (e === null || e === undefined) return module.nothingText
  return module.expectedText ? module.expectedText(e, doc) : String(e)
}

export function score(type: ExerciseType, doc: Doc, key: ExerciseKey, answers: Record<string, unknown>): Score {
  const module = exerciseModule(type)
  if (module.score) return module.score(doc, answers)
  const s: Score = { total: 0, correct: 0, wrong: 0, answered: 0 }
  for (const k of doc.keys) {
    const a = answers[k]
    const e = key[k]
    const answered = a !== undefined && a !== null
    if (e !== undefined) s.total++
    if (!answered) continue
    s.answered++
    if (isCorrect(module, e, a)) s.correct++
    else s.wrong++
  }
  return s
}
