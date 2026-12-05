<script setup lang="ts">
// Содержимое блока в тетради ученика: компонент показа берётся из реестра типов (app/blocks/registry.ts)
import type { BlockState, ViewBlock } from '#shared/types'
import { blockUi } from '~/blocks/registry'

const props = defineProps<{
  block: ViewBlock
  state?: BlockState
  interactive?: boolean
  highlighter?: string | null
}>()

const emit = defineEmits<{
  answer: [key: string, value: unknown]
  highlight: [from: number, to: number, color: string | null]
}>()
const view = computed(() => blockUi(props.block.type).view)
</script>

<template>
  <component
    :is="view" v-if="view" :block="block" :state="state" :interactive="interactive" :highlighter="highlighter"
    @answer="(k: string, v: unknown) => emit('answer', k, v)" @highlight="(f: number, t: number, c: string | null) => emit('highlight', f, t, c)"
  />
</template>
