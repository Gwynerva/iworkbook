<script setup lang="ts">
// Тело блока в тетради: образец и правило упражнения, затем само содержимое. Готовое упражнение закрыто для ответов,
// а маркер в нём остаётся только у учителя. Общее для тетради, вкладки ДЗ и предпросмотра в редакторе.
import type { BlockState, ViewBlock } from '#shared/types'

const props = defineProps<{ block: ViewBlock; state?: BlockState; teacher?: boolean; highlighter?: string | null }>()
const emit = defineEmits<{
  answer: [key: string, value: unknown]
  highlight: [from: number, to: number, color: string | null]
}>()
const done = computed(() => !!props.state?.done)
</script>

<template>
  <div v-if="block.sample || block.instruction" class="mb-3 space-y-2 text-body-medium">
    <p v-if="block.sample"><strong>Образец:</strong> {{ block.sample }}</p>
    <p v-if="block.instruction" class="rounded-md bg-secondary-container px-4 py-3 whitespace-pre-wrap text-on-secondary-container">{{ block.instruction }}</p>
  </div>
  <BlockContent
    :block="block" :state="state" :interactive="!done" :highlighter="teacher || !done ? highlighter : null"
    @answer="(k, v) => emit('answer', k, v)" @highlight="(f, t, c) => emit('highlight', f, t, c)"
  />
</template>
