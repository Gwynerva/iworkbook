// «Диктант»: строки «слово — перевод»; ученик видит одну сторону и пишет другую (варианты через |)
import type { PairsContent } from '../blocks/types'
import { defineExercise, normalizeWord, variantsCheck, type ExerciseKey } from './model'
import { normalizePairs, parsePairs } from './pairs'

export const dictation = defineExercise<PairsContent>({
  label: 'Диктант',
  defaultTitle: 'Словарный диктант',
  normalize: normalizePairs,
  parse(content) {
    const { pairs, errors } = parsePairs(content)
    const key: ExerciseKey = {}
    // Оборот ученику не передаётся: он и есть правильный ответ
    const list = pairs.map((p, i) => {
      key[`d${i}`] = p.back.split('|').map((v) => normalizeWord(v)).filter(Boolean)
      return { key: `d${i}`, front: p.front }
    })
    return { doc: { tokens: [], keys: list.map((p) => p.key), pairs: list }, key, errors }
  },
  validAnswer: (value) => typeof value === 'string' && value.length > 0 && value.length <= 200,
  ...variantsCheck(normalizeWord),
  typing: true,
})
