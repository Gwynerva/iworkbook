// «Свободный ответ»: условие задания; ученик пишет произвольный текст (сочинение), считаются слова.
// Правильного ответа нет — проверяет учитель.
import type { EssayContent } from '../blocks/types'
import { defineExercise } from './model'

/** Ключ единственного элемента упражнения */
export const ESSAY_KEY = 'a'

export const essay = defineExercise<EssayContent>({
  label: 'Свободный ответ',
  defaultTitle: 'Напишите ответ',
  normalize(c, raw) {
    const min = Math.min(100_000, Math.trunc(Number(raw.minWords)) || 0)
    return min > 0 ? { ...c, minWords: min } : c
  },
  parse(content) {
    const doc = { tokens: [], keys: [ESSAY_KEY], prompt: content.text, ...(content.minWords && content.minWords > 0 ? { minWords: Math.floor(content.minWords) } : {}) }
    return { doc, key: {}, errors: [] }
  },
  validAnswer: (value) => typeof value === 'string' && value.length <= 50_000,
  unchecked: true,
  score: (_doc, answers) => ({ total: 0, correct: 0, wrong: 0, answered: typeof answers[ESSAY_KEY] === 'string' && answers[ESSAY_KEY] ? 1 : 0 }),
  typing: true,
})
