<script setup lang="ts">
// Кусок текста, по которому можно водить маркером: start — его позиция в размечаемом тексте блока
import { highlightPieces } from '#shared/annotations'
import type { HighlightRange } from '#shared/types'

const props = defineProps<{ text: string; start: number; highlights?: HighlightRange[] }>()
const pieces = computed(() => highlightPieces(props.highlights ?? [], props.start, props.text.length))
</script>

<template>
  <span :data-m="start"
    ><template v-for="p in pieces" :key="p.from"
      ><span v-if="p.color" :class="`hl hl-${p.color}`">{{ text.slice(p.from - start, p.to - start) }}</span
      ><template v-else>{{ text.slice(p.from - start, p.to - start) }}</template></template
    ></span
  >
</template>
