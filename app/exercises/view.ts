// Единый интерфейс компонентов показа упражнения: любой вид упражнения показывается компонентом
// с этими свойствами и событиями answer(key, value), highlight(from, to, color).
import type { ExtractPropTypes, PropType } from 'vue'
import type { Doc, ExerciseKey, ExerciseType, Verdict } from '#shared/exercise'
import type { HighlightRange } from '#shared/types'
import { expectedText } from '~/utils/verdicts'

export const exerciseViewProps = {
  type: { type: String as PropType<ExerciseType>, required: true },
  doc: { type: Object as PropType<Doc>, required: true },
  answers: Object as PropType<Record<string, unknown>>,
  verdicts: Object as PropType<Record<string, Verdict>>,
  expected: Object as PropType<Record<string, unknown>>,
  interactive: Boolean,
  showKey: Object as PropType<ExerciseKey>,
  highlights: Array as PropType<HighlightRange[]>,
  highlighter: String as PropType<string | null>,
} as const

type ExerciseViewProps = ExtractPropTypes<typeof exerciseViewProps>

export const exerciseViewEmits = {
  answer: (key: string, _value: unknown) => typeof key === 'string',
  highlight: (from: number, to: number, color: string | null) =>
    Number.isInteger(from) && Number.isInteger(to) && (color === null || typeof color === 'string'),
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
