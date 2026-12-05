<script setup lang="ts">
import type { CopyBlock } from '#shared/types'
import type { BlockDrop } from '#shared/blockMoves'
import { blockTitle } from '#shared/blocks/registry'

const props = defineProps<{
  block: CopyBlock; workbookId?: string; notebooks: { id: string; title: string }[]
  selected: Set<string>; code?: string; change?: 'new' | 'changed'
  children?: string[]; maxSectionLevel?: number; collapsed: boolean; compact: boolean
  source: boolean; dragged: boolean; hiddenChild: boolean; inside: boolean; line?: BlockDrop['placement']
}>()
const emit = defineEmits<{
  edit: [block: CopyBlock]; toggle: []; compact: []; duplicate: []; duplicateTo: [target: string]
  remove: []; grip: []; gripKey: [event: KeyboardEvent]; moveInside: []
}>()
const locked = computed(() => !props.workbookId && (!props.block.own || props.block.own.kind === 'old'))
const section = computed(() => props.block.type === 'section')
const exportIds = computed(() => [props.block.id, ...(props.children ?? [])])
const grip = computed(() => ({
  label: 'Перенести блок: ' + blockTitle(props.block),
  'data-block-grip': props.block.id,
  'aria-describedby': 'block-drag-instructions',
  'aria-pressed': props.source || props.dragged,
  onClick: (e: MouseEvent) => { e.stopPropagation(); emit('grip') },
  onKeydown: (e: KeyboardEvent) => emit('gripKey', e),
}))
</script>

<template>
  <DraggableBlock :id="block.id" :data-section="section || undefined" :source="source" :hidden-child="hiddenChild" :line="line">
    <LockedBlock v-if="locked" :id="`block-${block.id}`" :block="block" class="scroll-mt-4" :change="change"
      :data-section-head="section ? block.id : undefined" :collapsed="collapsed" :code="code" :section-size="children?.length"
      @toggle="emit('toggle')" @duplicate="emit('duplicate')" @remove="emit('remove')">
      <template v-if="block.own" #grip><DragHandle compact v-bind="grip" /></template>
    </LockedBlock>
    <BlockEditor v-else :id="`block-${block.id}`" :model-value="block" class="scroll-mt-4" :change="change" :data-change="change"
      :data-section-head="section ? block.id : undefined" :collapsed="collapsed" :section-code="code" :max-section-level="maxSectionLevel"
      :section-size="children?.length" :export-ids="exportIds" :workbook-id="workbookId" :compact="compact" :notebooks="notebooks"
      @update:model-value="emit('edit', $event)" @toggle="emit('toggle')" @compact="emit('compact')" @duplicate="emit('duplicate')"
      @duplicate-to="emit('duplicateTo', $event)" @remove="emit('remove')">
      <template #grip><DragHandle compact v-bind="grip" /></template>
      <template #selection><BlockSelectionCheckbox v-if="!section && workbookId" :id="block.id" :selected="selected" :code="code" /></template>
    </BlockEditor>
    <button v-if="inside" type="button" class="insert-block-area is-moving my-2" @click="emit('moveInside')">
      <MaterialIcon name="move" />Внутрь раздела
    </button>
  </DraggableBlock>
</template>
