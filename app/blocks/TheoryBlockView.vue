<script setup lang="ts">
import type { BlockState, ViewBlock } from '#shared/types'

defineProps<{ block: ViewBlock; state?: BlockState; interactive?: boolean; highlighter?: string | null }>()
const emit = defineEmits<{ answer: [key: string, value: unknown]; highlight: [from: number, to: number, color: string | null] }>()
</script>

<template>
  <TheoryContent :html="block.html || ''" :highlights="state?.highlights" :highlighter="highlighter" @highlight="(from, to, color) => emit('highlight', from, to, color)" />
</template>
