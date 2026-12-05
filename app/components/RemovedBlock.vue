<script setup lang="ts">
// Блок, удалённый в редакторе, но ещё не сохранённый: остаётся на своём месте, пока правки не сохранены,
// и его можно вернуть.
import { blockTitle } from '#shared/blocks/registry'
import { BLOCK_LABELS, type CopyBlock } from '#shared/types'

defineProps<{ block: CopyBlock }>()
defineEmits<{ restore: [] }>()
</script>

<template>
  <div class="my-2 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-md border border-l-4 border-outline-variant !border-l-error bg-surface-container-low py-1.5 pr-2 pl-4" data-change="removed">
    <span class="truncate rounded-sm bg-error-container px-2 py-0.5 text-label-medium font-medium text-on-error-container">Удалён · {{ BLOCK_LABELS[block.type] }}</span>
    <span class="min-w-0 flex-1 basis-40 truncate px-2 text-on-surface-variant line-through" :class="block.type === 'section' ? 'text-title-medium' : 'text-body-large'">{{ blockTitle(block) }}</span>
    <button type="button" class="btn-text btn-sm" @click="$emit('restore')"><MaterialIcon name="undo" />Вернуть</button>
  </div>
</template>
