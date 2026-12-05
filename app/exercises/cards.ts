import { defineExerciseUi } from './ui'
import PairsOptions from './options/PairsOptions.vue'
import CardsExercise from './views/CardsExercise.vue'

export default defineExerciseUi({
  help: 'Каждая строка — карточка: «слово — перевод» (тире с пробелами, табуляция или «=»). Можно вставить столбцы прямо из таблицы.',
  view: CardsExercise,
  options: PairsOptions,
  optionsProps: { label: 'Лицевая сторона — перевод' },
  preview: 'key',
  summary: (parsed) => `Пар: ${parsed.doc.pairs?.length ?? 0}`,
})
