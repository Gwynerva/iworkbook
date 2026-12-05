<script setup lang="ts">
// Шапка рабочего экрана: строка с названием и настройками и, если переданы слоты modes / tools, вторая строка инструментов.
withDefaults(defineProps<{back?:boolean}>(),{back:true})
</script>
<template>
  <header class="workspace-header shrink-0 border-b border-outline-variant bg-surface-container-low">
    <div class="flex h-14 min-w-0 items-center gap-1 px-2 sm:gap-2 sm:px-3">
      <NuxtLink v-if="back" to="/" class="icon-btn" title="Все тетради" aria-label="Все тетради"><MaterialIcon name="back" /></NuxtLink>
      <div class="min-w-0 flex-1"><slot name="title" /></div>
      <slot name="participants" />
      <slot name="settings" />
    </div>
    <div v-if="$slots.modes || $slots.tools" class="flex min-h-12 min-w-0 items-center gap-1 px-2 pb-1 sm:gap-2 sm:px-3">
      <slot name="modes" />
      <div v-if="$slots.modes" class="min-w-0 flex-1" />
      <slot name="tools" />
    </div>
  </header>
</template>
