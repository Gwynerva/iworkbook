import { defineExerciseUi } from './ui'
import options from './options/FillTableOptions.vue'
import view from './views/FillTableExercise.vue'

export default defineExerciseUi({
  help: 'Заполните ячейки с исходными данными. Пустые ячейки предназначены для ученика. Новая строка или столбец добавляется после выбранной ячейки.',
  options, view, noText: true, preview: 'none',
  summary: () => '',
})
