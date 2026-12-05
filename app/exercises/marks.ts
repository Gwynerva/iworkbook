import { defineExerciseUi, keyCount } from './ui'
import MarksOptions from './options/MarksOptions.vue'
import InlineExercise from './views/InlineExercise.vue'

export default defineExerciseUi({
  help: 'Вставьте текст, отметьте, какие выделения доступны ученику, и щёлкайте по словам в предпросмотре, чтобы задать правильный ответ.',
  view: InlineExercise,
  options: MarksOptions,
  preview: 'pick',
  summary: (parsed) => `Отмечено слов: ${keyCount(parsed)}`,
})
