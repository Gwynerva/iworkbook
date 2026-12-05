import { defineExerciseUi, keyCount } from './ui'
import TableExercise from './views/TableExercise.vue'

export default defineExerciseUi({
  help: 'Каждая строка — столбец таблицы: название, двоеточие и слова через запятую. Например:\nСлитно: полчаса, полдень\nЧерез дефис: пол-яблока, пол-лимона',
  view: TableExercise,
  preview: 'key',
  summary: (parsed) => `Слов: ${keyCount(parsed)}, столбцов: ${parsed.doc.columns?.length ?? 0}`,
})
