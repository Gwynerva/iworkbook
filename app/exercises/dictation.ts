import { defineExerciseUi } from './ui'
import PairsOptions from './options/PairsOptions.vue'
import DictationExercise from './views/DictationExercise.vue'

export default defineExerciseUi({
  help: 'Каждая строка: «слово — перевод». Ученик видит одну сторону и пишет другую. Если подходит несколько ответов — через черту: машина | автомобиль.',
  view: DictationExercise,
  options: PairsOptions,
  optionsProps: { label: 'Показывать перевод, ученик пишет слово' },
  preview: 'key',
  summary: (parsed) => `Пар: ${parsed.doc.pairs?.length ?? 0}`,
})
