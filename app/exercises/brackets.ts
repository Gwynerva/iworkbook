import { defineExerciseUi } from './ui'
import ImportOptions from './options/ImportOptions.vue'
import InlineExercise from './views/InlineExercise.vue'

export default defineExerciseUi({
  help: 'Слово со скобками — между слешами, между частями знак правильного написания: /пол-яблока/ — через дефис, /пол+часа/ — слитно, /не был/ — раздельно. Ученик увидит (пол)яблока и выберет написание.',
  view: InlineExercise,
  options: ImportOptions,
  preview: 'key',
  summary: (parsed) => `Заданий: ${parsed.doc.keys.length}`,
})
