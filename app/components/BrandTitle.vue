<script setup lang="ts">
// Единая шапка тетради: [иконка тетради] и две строки — сверху мелко имя учителя, под ним название.
// Название можно заменить слотом (в редакторе там поле ввода), иконку тетради — слотом icon (меню загрузки).
defineProps<{ teacherName?: string; icon?: string | null; title?: string }>()
</script>

<template>
  <div class="flex min-w-0 items-center gap-3">
    <slot name="icon"><WorkbookIcon :src="icon" size="lg" /></slot>
    <div class="flex min-w-0 flex-1 flex-col justify-center">
      <span v-if="teacherName" class="truncate text-label-medium text-on-surface-variant" :title="teacherName">{{ teacherName }}</span>
      <div class="min-w-0 truncate text-title-medium font-medium text-on-surface">
        <slot><span :title="title">{{ title }}</span></slot>
      </div>
    </div>
  </div>
</template>
