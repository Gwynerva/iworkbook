// «Выделить слова»: ученик выделяет слова жирным, курсивом, цветом или фоном.
// Учитель выбирает, какие выделения доступны (tools); не выбрано ничего — доступны все.
import type { MarksContent } from '../blocks/types'
import { defineExercise } from './model'
import { normalizeRoles, parseWords, registerTools, wordsTexts } from './words'

export type MarkStyle = 'bold' | 'italic' | 'red' | 'blue' | 'green' | 'bgYellow' | 'bgGreen' | 'bgBlue'
export const MARK_STYLES: MarkStyle[] = ['bold', 'italic', 'red', 'blue', 'green', 'bgYellow', 'bgGreen', 'bgBlue']
export const MARK_LABELS: Record<MarkStyle, string> = {
  bold: 'Жирный',
  italic: 'Курсив',
  red: 'Красный цвет',
  blue: 'Синий цвет',
  green: 'Зелёный цвет',
  bgYellow: 'Жёлтый фон',
  bgGreen: 'Зелёный фон',
  bgBlue: 'Голубой фон',
}
registerTools(Object.fromEntries(MARK_STYLES.map((style) => [style, { label: MARK_LABELS[style], class: `m-${style}` }])))

/** Доступные ученику выделения: выбранные учителем или все */
function available(tools: unknown): MarkStyle[] {
  const chosen = Array.isArray(tools) ? MARK_STYLES.filter((t) => tools.includes(t)) : []
  return chosen.length ? chosen : MARK_STYLES
}

export const marks = defineExercise<MarksContent>({
  label: 'Выделение слов',
  defaultTitle: 'Выделите слова',
  normalize(c, raw) {
    const tools = Array.isArray(raw.tools) ? MARK_STYLES.filter((t) => (raw.tools as unknown[]).includes(t)) : []
    const roles = normalizeRoles(c.text, raw.roles, available(tools))
    return { ...c, ...(roles ? { roles } : {}), ...(tools.length ? { tools } : {}) }
  },
  parse: (content) => parseWords(content.text, content.roles ?? {}, available(content.tools)),
  validAnswer: (value) => (MARK_STYLES as unknown[]).includes(value),
  ...wordsTexts,
})
