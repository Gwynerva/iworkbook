<script setup lang="ts">
import { BLOCK_LABELS, type BlockType } from '#shared/types'

defineProps<{ code?: string; type: BlockType; showType?: boolean }>()
</script>

<template>
  <span
    v-if="code"
    class="whitespace-nowrap text-primary"
    :class="{ 'tabular-nums': type === 'section' }"
    :tabindex="showType ? 0 : undefined"
    :title="showType ? BLOCK_LABELS[type] : undefined"
  >{{ code }}<span v-if="showType" class="sr-only"> · {{ BLOCK_LABELS[type] }}</span></span>
</template>
