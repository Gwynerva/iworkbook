import { defineExerciseUi, keyCount } from './ui'
import InlineExercise from './views/InlineExercise.vue'

export default defineExerciseUi({
  help: 'Вставьте текст, затем щёлкайте по словам в предпросмотре и выбирайте член предложения.',
  view: InlineExercise,
  preview: 'pick',
  summary: (parsed) => `Отмечено слов: ${keyCount(parsed)}`,
})
