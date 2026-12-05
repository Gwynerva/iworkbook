<script setup lang="ts">
// Текстовое поле упражнения без токенов (карточка, столбец, условие): по нему можно водить маркером
import { exerciseFields } from '#shared/annotations'
import type { Doc } from '#shared/exercise'
import type { HighlightRange } from '#shared/types'
const props = defineProps<{ doc: Doc; field: string; highlights?: HighlightRange[]; highlighter?: string | null }>()
defineEmits<{ highlight: [from: number, to: number, color: string | null] }>()
const part = computed(() => exerciseFields(props.doc).find((f) => f.id === props.field))
const html = computed(() => (part.value?.text ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'))
</script>
<template><TheoryContent as="span" :html="html" :offset="part?.offset" :highlights="highlights" :highlighter="highlighter" @highlight="(from, to, color) => $emit('highlight', from, to, color)" /></template>
