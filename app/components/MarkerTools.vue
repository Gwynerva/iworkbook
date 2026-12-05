<script setup lang="ts">
import { HIGHLIGHT_COLORS } from '#shared/types'
const model = defineModel<string | null>({ required: true })
const labels = { yellow: 'Жёлтый маркер', green: 'Зелёный маркер', blue: 'Синий маркер', pink: 'Розовый маркер' }
</script>
<template><div class="flex shrink-0 items-center gap-1" aria-label="Выделение текста"><button v-for="c in HIGHLIGHT_COLORS" :key="c" class="marker-tool" :class="[`hl-swatch-${c}`, { selected: model === c }]" :title="labels[c]" :aria-label="labels[c]" :aria-pressed="model === c" @click="model = model === c ? null : c" /><button class="tool-button" title="Ластик" aria-label="Ластик" :aria-pressed="model === 'erase'" @click="model = model === 'erase' ? null : 'erase'"><MaterialIcon name="erase" /></button></div></template>
