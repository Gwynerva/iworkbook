// «Распределить по таблице»: строки «Столбец: слово, слово» — ученик раскладывает слова по столбцам
import { defineExercise, shuffled, type ExerciseKey } from './model'

export const table = defineExercise({
  label: 'Сортировка',
  defaultTitle: 'Распределите слова по столбцам',
  parse({ text }) {
    const columns: string[] = []
    const cards: { key: string; text: string }[] = []
    const key: ExerciseKey = {}
    const errors: string[] = []
    for (const line of text.split(/\r?\n/)) {
      if (!line.trim()) continue
      const sep = line.indexOf(':')
      if (sep < 0) {
        errors.push(`«${line.trim()}»: после названия столбца нужно двоеточие`)
        continue
      }
      const col = columns.push(line.slice(0, sep).trim()) - 1
      for (const word of line.slice(sep + 1).split(/[,;]/)) {
        if (!word.trim()) continue
        const k = `t${cards.length}`
        key[k] = col
        cards.push({ key: k, text: word.trim() })
      }
    }
    // Порядок карточек не должен подсказывать ответ
    const mixed = shuffled(cards, text)
    return { doc: { tokens: [], keys: mixed.map((c) => c.key), columns, cards: mixed }, key, errors }
  },
  validAnswer: (value) => Number.isInteger(value) && (value as number) >= 0 && (value as number) < 100,
  expectedText: (expected, doc) => doc.columns?.[expected as number],
})
