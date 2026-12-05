import { defineExerciseUi } from './ui'
import ImportOptions from './options/ImportOptions.vue'
import InlineExercise from './views/InlineExercise.vue'

export default defineExerciseUi({
  help: 'Правильную букву пишите между слешами: уд/а/рить — ученик впишет её сам. Несколько вариантов — пр/е/и/красный: ученик выберет из них, правильный пишите первым. Обычный слеш в тексте — \\/.',
  view: InlineExercise,
  options: ImportOptions,
  preview: 'key',
  summary: (parsed) => `Заданий: ${parsed.doc.keys.length}`,
})
