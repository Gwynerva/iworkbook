<script setup lang="ts">
import type { ExerciseType } from '#shared/exercise'
import { MARK_LABELS, MARK_STYLES, toolClass, type MarkStyle } from '#shared/exercise'
import type { MarksContent } from '#shared/blocks/types'

// Какие выделения доступны ученику; не выбрано ничего — доступны все
defineProps<{ type: ExerciseType }>()
const content = defineModel<MarksContent>({ required: true })
const patch = usePatch(content)

const tools = computed(() => (content.value.tools?.length ? content.value.tools : MARK_STYLES))
function toggle(tool: MarkStyle) {
  const next = tools.value.includes(tool) ? tools.value.filter((x) => x !== tool) : [...tools.value, tool]
  if (next.length) patch({ tools: MARK_STYLES.filter((x) => next.includes(x)) })
}
</script>

<template>
  <div class="flex flex-wrap gap-2 text-body-medium">
    <span class="self-center text-on-surface-variant">Доступно ученику:</span>
    <button v-for="t in MARK_STYLES" :key="t" type="button" :aria-pressed="tools.includes(t)" :class="tools.includes(t) ? 'chip-selected' : 'chip'" @click="toggle(t)">
      <span :class="toolClass(t)">{{ MARK_LABELS[t] }}</span>
    </button>
  </div>
</template>
