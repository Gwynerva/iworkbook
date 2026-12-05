// Клиентский реестр типов блоков: какими компонентами блок правится, показывается и печатается.
// Вместе с определением типа в shared/blocks/registry.ts это всё, что нужно новому типу блока:
// редактор, тетрадь ученика, печать и редактор копии берут компоненты отсюда и о конкретных типах не знают.
//
// Интерфейсы компонентов:
//   editor — v-model: содержимое блока (content), prop type
//   view   — props block (ViewBlock), state, interactive, highlighter; события answer(key, value), highlight(from, to, color)
//   print  — props block (Block), answers (печатать ли правильные ответы)
import type { Component } from 'vue'
import { blockDefinition, type BlockGroup } from '#shared/blocks/registry'
import type { BlockType } from '#shared/types'
import ExerciseBlockEditor from '~/components/ExerciseEditor.vue'
import ExerciseBlockPrint from './ExerciseBlockPrint.vue'
import ExerciseBlockView from './ExerciseBlockView.vue'
import LinkBlockEditor from './LinkBlockEditor.vue'
import LinkBlockPrint from './LinkBlockPrint.vue'
import LinkBlockView from './LinkBlockView.vue'
import TheoryBlockEditor from './TheoryBlockEditor.vue'
import TheoryBlockPrint from './TheoryBlockPrint.vue'
import TheoryBlockView from './TheoryBlockView.vue'

export interface BlockUi {
  editor?: Component
  view?: Component
  print?: Component
}

/** Компоненты по умолчанию для группы типов: все упражнения правятся и показываются одним набором */
const GROUP_UI: Record<BlockGroup, BlockUi> = {
  section: {},
  material: {},
  exercise: { editor: ExerciseBlockEditor, view: ExerciseBlockView, print: ExerciseBlockPrint },
}

/** Компоненты конкретных типов */
const TYPE_UI: Partial<Record<BlockType, BlockUi>> = {
  theory: { editor: TheoryBlockEditor, view: TheoryBlockView, print: TheoryBlockPrint },
  link: { editor: LinkBlockEditor, view: LinkBlockView, print: LinkBlockPrint },
}

export function blockUi(type: BlockType): BlockUi {
  return TYPE_UI[type] ?? GROUP_UI[blockDefinition(type).group]
}
