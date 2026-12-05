// Единый интерфейс компонентов показа упражнения: любой вид упражнения показывается компонентом
// с этими свойствами и событиями answer(key, value), highlight(from, to, color).
import type { Doc, ExerciseKey, ExerciseType, Verdict } from '#shared/exercise'
import type { HighlightRange } from '#shared/types'
import { expectedText } from '~/utils/verdicts'

export interface ExerciseViewProps {
  type: ExerciseType
  doc: Doc
  answers?: Record<string, unknown>
  verdicts?: Record<string, Verdict>
  /** Правильные ответы для попапа проверки */
  expected?: Record<string, unknown>
  /** Можно ли отвечать */
  interactive?: boolean
  /** Предпросмотр в редакторе: показать правильные ответы */
  showKey?: ExerciseKey
  /** Пометки маркером: закрашенные отрезки размечаемого текста блока */
  highlights?: HighlightRange[]
  /** Включён маркер: цвет или 'erase' (ластик) */
  highlighter?: string | null
}

export interface ExerciseViewEmits {
  answer: [key: string, value: unknown]
  highlight: [from: number, to: number, color: string | null]
}

/** Значение поля: ответ, а в предпросмотре редактора — правильный ответ (из нескольких — первый) */
export function shownValue(props: ExerciseViewProps, key: string): unknown {
  const a = props.answers?.[key]
  if (a !== undefined && a !== null) return a
  const e = props.showKey?.[key]
  return Array.isArray(e) ? e[0] : e
}

/** Попапы проверки упражнения (useVerdictTips) с его вердиктами и правильными ответами */
export function useExerciseTips(props: ExerciseViewProps, canAnswer: (key: string) => boolean) {
  return useVerdictTips({ verdict: (key) => props.verdicts?.[key], expected: (key) => expectedText(props.type, props.doc, props.expected, key), canAnswer })
}
