<script setup lang="ts">
// Узкий grip для переноса. Атрибуты (data-* для SortableJS, aria-*, обработчики) и классы передаёт место использования;
// в слоте можно заменить значок. Подсказки нет: ручка и курсор говорят сами за себя.
defineProps<{ label: string; compact?: boolean }>()
</script>

<template>
  <button type="button" :class="compact ? 'row-control cursor-grab touch-none active:cursor-grabbing' : 'drag-handle'" :aria-label="label">
    <slot><MaterialIcon name="grip" /></slot>
  </button>
</template>
