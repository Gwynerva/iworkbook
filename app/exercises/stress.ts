import { defineExerciseUi } from './ui'
import view from './views/StressExercise.vue'

export default defineExerciseUi({
  help: 'Запишите слова через пробел или с новой строки. Ударную гласную сделайте заглавной: Иксы, звонИт. Знаки препинания между словами не нужны.',
  view, textPlaceholder: 'Иксы звонИт добелА', preview: 'key',
  summary: () => '',
})
