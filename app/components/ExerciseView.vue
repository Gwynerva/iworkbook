<script setup lang="ts">
// Показ упражнения любого вида: компонент берётся из клиентского модуля упражнения (app/exercises)
import type { ExerciseViewEmits, ExerciseViewProps } from '../exercises/view'
import { exerciseUi } from '~/exercises/registry'

const props = defineProps<ExerciseViewProps>()
const emit = defineEmits<ExerciseViewEmits>()
</script>

<template>
  <component
    :is="exerciseUi(type).view" v-bind="props"
    @answer="(k: string, v: unknown) => emit('answer', k, v)" @highlight="(f: number, t: number, c: string | null) => emit('highlight', f, t, c)"
  />
</template>
