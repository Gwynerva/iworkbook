import type { ExerciseBase } from '../blocks/types'
import { Builder, defineExercise } from './model'

export const vowel = (letter: string) => /^[аеёиоуыэюя]$/iu.test(letter)
const stressed = /[АЕЁИОУЫЭЮЯ]/g

export const stress = defineExercise<ExerciseBase>({
  label: 'Ударение', defaultTitle: 'Поставьте ударение',
  parse(c) {
    const b = new Builder(), key: Record<string, number> = {}, errors: string[] = []
    for (const word of c.text.trim().split(/\s+/u).filter(Boolean)) {
      const id = 'w' + b.keys.length
      if (!/^[а-яё]+(?:-[а-яё]+)*$/iu.test(word) || word.match(stressed)?.length !== 1)
        errors.push('«' + word + '»: введите слово с одной заглавной ударной гласной.')
      else key[id] = word.search(stressed)
      if (b.keys.length) b.push({ k: 'space' })
      b.item({ k: 'word', key: id, text: word.toLowerCase() })
    }
    return { doc: b.doc(), key, errors }
  },
  validAnswer: v => typeof v === 'number' && Number.isInteger(v) && v >= 0,
})
