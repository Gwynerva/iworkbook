<script setup lang="ts">
// Показ упражнения любого вида: компонент берётся из клиентского модуля упражнения (app/exercises)
import { exerciseViewEmits, exerciseViewProps } from '../exercises/view'
import { exerciseUi } from '~/exercises/registry'

const props = defineProps(exerciseViewProps)
const emit = defineEmits(exerciseViewEmits)
provideExerciseFields(() => props.doc)
</script>

<template>
  <component
    :is="exerciseUi(type).view" v-bind="props" :interactive="interactive && (!highlighter || type === 'cards')"
    @answer="(k: string, v: unknown) => emit('answer', k, v)" @highlight="(f: number, t: number, c: string | null) => emit('highlight', f, t, c)"
  />
</template>
