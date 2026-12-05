import { defineExerciseUi } from './ui'
import options from './options/EditingOptions.vue'
import view from './views/EditingExercise.vue'

export default defineExerciseUi({
  help: 'Подготовьте исходный текст. Ученик сможет изменить его и оформить по своему усмотрению.',
  options, view, noText: true, preview: 'none',
  summary: () => '',
})
