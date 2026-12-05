// Клиентский реестр видов упражнений. Новый вид упражнения: модуль логики в shared/exercises,
// клиентский модуль в этой папке (см. ExerciseUi в ui.ts) и строка здесь.
import type { ExerciseType } from '#shared/exercise'
import brackets from './brackets'
import cards from './cards'
import dictation from './dictation'
import essay from './essay'
import stress from './stress'
import editing from './editing'
import fillTable from './fillTable'
import gaps from './gaps'
import marks from './marks'
import members from './members'
import matching from './matching'
import punctuation from './punctuation'
import table from './table'
import type { ExerciseUi } from './ui'

const EXERCISE_UI: Record<ExerciseType, ExerciseUi> = {
  gaps,
  brackets,
  punctuation,
  members,
  marks,
  table,
  matching,
  essay,
  stress,
  editing,
  fillTable,
  cards,
  dictation,
}

export function exerciseUi(type: ExerciseType): ExerciseUi {
  return EXERCISE_UI[type]
}
