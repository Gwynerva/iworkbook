<script setup lang="ts">
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot } from 'reka-ui'
import { BLOCK_LABELS, type BlockType } from '#shared/types'
import { blockPickerGroups } from '~/utils/blockPicker'

const props = defineProps<{ anchor: HTMLButtonElement }>()
const emit = defineEmits<{ cancel: []; add: [type: BlockType] }>()
const search = ref<HTMLInputElement>()
const query = ref(''), selected = ref(0), listId = useId()
const results = computed(() => blockPickerGroups(query.value).flatMap(group => group.types))
watch(query, () => { selected.value = 0 })
function navigate(delta: number) {
  if (!results.value.length) return
  selected.value = (selected.value + delta + results.value.length) % results.value.length
  document.getElementById(listId + results.value[selected.value])?.scrollIntoView({block:'nearest'})
}
function cancel() {
  emit('cancel')
  nextTick(() => props.anchor.focus({preventScroll:true}))
}
function choose() {
  const type = results.value[selected.value]
  if (type) emit('add',type)
}
</script>
<template>
  <PopoverRoot open @update:open="!$event && emit('cancel')">
    <PopoverAnchor :reference="anchor" as="span" hidden />
    <PopoverPortal>
      <PopoverContent data-block-picker aria-label="Добавить блок" align="center" :side-offset="4" :collision-padding="8"
        class="popover-surface z-popover flex max-h-[min(20rem,var(--reka-popover-content-available-height))] w-80 max-w-[calc(100vw-1rem)] flex-col overflow-hidden"
        @interact-outside="anchor.contains($event.target as Node) && $event.preventDefault()"
        @open-auto-focus.prevent="search?.focus({preventScroll:true})" @close-auto-focus.prevent @escape-key-down.prevent="cancel">
        <div class="shrink-0 p-2"><input ref="search" v-model="query" role="combobox" aria-expanded="true" aria-autocomplete="list" :aria-controls="listId" :aria-activedescendant="results[selected] ? listId+results[selected] : undefined" class="input-base h-8 px-2 text-label-large font-semibold placeholder:font-semibold" aria-label="Найти тип блока" placeholder="Найти тип блока" @keydown.down.prevent="navigate(1)" @keydown.up.prevent="navigate(-1)" @keydown.enter.prevent="choose" /></div>
        <div :id="listId" role="listbox" aria-label="Виды блоков" class="min-h-0 overflow-y-auto pb-2">
          <button v-for="type in results" :id="listId+type" :key="type" type="button" role="option" tabindex="-1" :aria-selected="results[selected]===type" :data-block-type="type" class="menu-item !min-h-9 aria-selected:bg-secondary-container" @mousedown.prevent @click="emit('add',type)">{{ BLOCK_LABELS[type] }}</button>
          <p v-if="!results.length" class="px-3 py-2 text-body-small text-on-surface-variant" role="status">Ничего не найдено</p>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
