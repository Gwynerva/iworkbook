<script setup lang="ts">
import type { BlockState, ViewBlock } from '#shared/types'

defineProps<{ block: ViewBlock; state?: BlockState; interactive?: boolean; highlighter?: string | null }>()
defineEmits<{ answer: [key: string, value: unknown]; highlight: [from: number, to: number, color: string | null] }>()
</script>

<template>
  <div class="flex flex-col gap-2">
    <a v-if="block.url" :href="block.url" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 text-body-large text-primary underline underline-offset-2">
      <MaterialIcon name="open" class="!size-5" /> {{ block.label || block.url }}
    </a>
    <a v-if="block.fileUrl" :href="block.fileUrl" target="_blank" class="inline-flex items-center gap-2 text-body-large text-primary underline underline-offset-2">
      <MaterialIcon name="attach" class="!size-5" /> {{ (block.url ? '' : block.label) || block.fileName }}
    </a>
  </div>
</template>
