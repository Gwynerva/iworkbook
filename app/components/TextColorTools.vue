<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'
import { colorTools } from '~/utils/textColors'

const props = defineProps<{ editor?: Editor }>()
const opened = ref(''), applied = ref(false), custom = ref('#4466aa')
const palette = [
  ['Чёрный','#222222'], ['Белый','#ffffff'], ['Синий','#365db8'], ['Красный','#b83f45'],
  ['Зелёный','#26805a'], ['Фиолетовый','#8050a0'], ['Жёлтый','#ffe190'], ['Мятный','#a8e6c8'],
]
function apply(name: string, value?: string) {
  const editor = props.editor
  if (!editor) return
  const chain = editor.chain()
  if (value) chain.setMark(name, { value }).run()
  else chain.unsetMark(name).run()
  applied.value = true
  opened.value = ''
  editor.view.focus()
}
function closeFocus(event: Event) {
  if (applied.value) {
    event.preventDefault()
    applied.value = false
  }
}
function toggle(name: string, open: boolean) {
  if (open || opened.value === name) opened.value = open ? name : ''
}
</script>
<template>
  <PopoverRoot v-for="tool in colorTools" :key="tool.name" :open="opened === tool.name" @update:open="toggle(tool.name, $event)">
    <PopoverTrigger as-child>
      <button type="button" class="row-control" :title="tool.label" :aria-label="tool.label" :disabled="!editor" @mousedown.prevent>
        <span class="rounded-xs px-1 font-bold" :class="tool.name === 'inkColor' ? 'border-b-2 border-primary' : 'bg-secondary-container text-on-secondary-container'" aria-hidden="true">А</span>
      </button>
    </PopoverTrigger>
    <PopoverPortal><PopoverContent class="popover-surface ui-pop z-popover w-56 space-y-2 p-3" align="start" :collision-padding="8" :aria-label="tool.label" @close-auto-focus="closeFocus">
      <p class="text-label-large">{{ tool.label }}</p>
      <div class="grid grid-cols-4 gap-1"><button v-for="[label,value] in palette" :key="value" type="button" class="row-control" :aria-label="label" :title="label" @click="apply(tool.name,value)"><span class="size-6 rounded-full border border-outline" :style="{backgroundColor:value}" /></button></div>
      <label class="flex items-center gap-2 text-body-small">Свой цвет <input v-model="custom" type="color" /></label>
      <div class="flex gap-1"><button type="button" class="btn-tonal btn-sm" @click="apply(tool.name,custom)">Применить</button><button type="button" class="btn-text btn-sm" @click="apply(tool.name)">Сбросить</button></div>
    </PopoverContent></PopoverPortal>
  </PopoverRoot>
</template>
