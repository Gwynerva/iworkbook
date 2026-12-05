import { defineExerciseUi } from './ui'
import EssayOptions from './options/EssayOptions.vue'
import EssayExercise from './views/EssayExercise.vue'

export default defineExerciseUi({
  help: 'Напишите условие задания. Ученик получит поле для ответа со счётчиком слов; ответ не проверяется автоматически.',
  view: EssayExercise,
  options: EssayOptions,
  textPlaceholder: 'Условие задания',
  preview: 'none',
  summary: () => '',
})
