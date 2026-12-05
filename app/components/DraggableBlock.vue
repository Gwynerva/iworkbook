<script setup lang="ts">
// Обёртка блока редактора для SortableJS (data-editor-block) с индикацией места переноса.
// hiddenChild — блок внутри переносимого раздела: на время переноса скрыт, едет только заголовок раздела.
defineProps<{ id: string; source?: boolean; hiddenChild?: boolean; line?: 'before' | 'after' | 'inside' }>()
</script>
<template><div :data-editor-block="id" class="relative" :class="{ 'opacity-40': source, hidden: hiddenChild }">
  <div v-if="line==='before'" class="pointer-events-none absolute -top-2 inset-x-0 z-30 h-1 rounded-full bg-primary"/>
  <div :class="{ 'rounded-md ring-2 ring-inset ring-primary': line==='inside' }"><slot /></div>
  <div v-if="line==='after'" class="pointer-events-none absolute -bottom-2 inset-x-0 z-30 h-1 rounded-full bg-primary"/>
</div></template>
