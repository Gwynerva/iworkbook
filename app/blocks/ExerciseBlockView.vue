<script setup lang="ts">
import type { ExerciseType } from '#shared/exercise'
import type { BlockState, ViewBlock } from '#shared/types'

defineProps<{ block: ViewBlock; state?: BlockState; interactive?: boolean; highlighter?: string | null }>()
const emit = defineEmits<{ answer: [key: string, value: unknown]; highlight: [from: number, to: number, color: string | null] }>()
</script>

<template>
  <ExerciseView
    v-if="block.doc"
    :type="block.type as ExerciseType"
    :doc="block.doc"
    :answers="state?.answers"
    :verdicts="state?.verdicts"
    :expected="state?.expected"
    :interactive="interactive"
    :highlights="state?.highlights"
    :highlighter="highlighter"
    @answer="(k, v) => emit('answer', k, v)"
    @highlight="(f, t, c) => emit('highlight', f, t, c)"
  />
</template>
