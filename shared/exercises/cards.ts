// «Флеш-карточки»: строки «слово — перевод»; ученик переворачивает карточки и отмечает «знаю / не знаю».
// Правильного ответа нет: результат — сколько карточек ученик отметил как выученные.
import type { PairsContent } from '../blocks/types'
import { defineExercise } from './model'
import { normalizePairs, parsePairs } from './pairs'

export const cards = defineExercise<PairsContent>({
  label: 'Флеш-карточки',
  defaultTitle: 'Выучите слова',
  normalize: normalizePairs,
  parse(content) {
    const { pairs, errors } = parsePairs(content)
    const list = pairs.map((p, i) => ({ key: `c${i}`, ...p }))
    return { doc: { tokens: [], keys: list.map((p) => p.key), pairs: list }, key: {}, errors }
  },
  validAnswer: (value) => value === 'known' || value === 'unknown',
  unchecked: true,
  score(doc, answers) {
    const s = { total: doc.keys.length, correct: 0, wrong: 0, answered: 0 }
    for (const k of doc.keys) {
      if (!answers[k]) continue
      s.answered++
      if (answers[k] === 'known') s.correct++
    }
    return s
  },
  scoreWord: 'знает',
})
