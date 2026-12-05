import { defineExerciseUi, keyCount } from './ui'
import MatchingOptions from './options/MatchingOptions.vue'
import MatchingExercise from './views/MatchingExercise.vue'

export default defineExerciseUi({
  help: 'Заполните пары: слева элемент, справа — его пара. В каждой ячейке может быть текст, картинка или и то и другое. Ученик увидит правый столбец перемешанным и соединит элементы линиями.',
  view: MatchingExercise,
  options: MatchingOptions,
  noText: true,
  preview: 'key',
  summary: (parsed) => `Пар: ${keyCount(parsed)}`,
})
