// Знаки препинания: какие знаки расставляет ученик, учитель выбирает в настройках блока
import { defineExerciseUi, keyCount } from './ui'
import PunctuationOptions from './options/PunctuationOptions.vue'
import InlineExercise from './views/InlineExercise.vue'

export default defineExerciseUi({
  help: 'Вставьте текст с правильно расставленными знаками и отметьте, какие из них расставляет ученик: запятые, тире, двоеточия, кавычки и другие. Ученик увидит текст без этих знаков и поставит их в промежутки между словами. Остальные знаки останутся в тексте.',
  view: InlineExercise,
  options: PunctuationOptions,
  optionsBelow: true,
  preview: 'key',
  summary: (parsed) => `Знаков: ${keyCount(parsed)}`,
})
