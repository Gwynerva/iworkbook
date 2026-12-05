<script setup lang="ts">
defineProps<{ selected: Set<string>; notebooks: { id: string; title: string }[]; workbookId: string }>()
const emit = defineEmits<{ duplicate: []; duplicateTo: [id: string]; remove: [] }>()
</script>
<template>
  <div v-if="selected.size" class="mb-4 flex flex-wrap items-center gap-2 rounded-md bg-secondary-container py-2 pr-2 pl-4 text-on-secondary-container">
    <span class="mr-auto text-label-large font-medium">Выбрано: {{ selected.size }}</span>
    <UiMenu v-if="notebooks.length" label="Дублировать выбранные блоки">
      <template #trigger><button class="btn-text btn-sm">Дублировать</button></template>
      <UiMenuItem icon="duplicate" @select="emit('duplicate')">В эту тетрадь</UiMenuItem>
      <p class="px-4 pt-2 pb-1 text-label-medium text-on-surface-variant">В другую тетрадь</p>
      <UiMenuItem v-for="n in notebooks" :key="n.id" icon="book" @select="emit('duplicateTo', n.id)">{{ n.title }}</UiMenuItem>
    </UiMenu>
    <button v-else class="btn-text btn-sm" @click="emit('duplicate')">Дублировать</button>
    <ExportMenu :workbook-id="workbookId" :block-ids="[...selected]" />
    <button class="btn-text btn-sm !text-error" @click="emit('remove')">Удалить</button>
    <button class="btn-text btn-sm" @click="selected.clear()">Снять выбор</button>
  </div>
</template>
