<script setup lang="ts">
import type { ExerciseType } from '#shared/exercise'
import type { PairsContent } from '#shared/blocks/types'

// Поменять стороны пары местами: показывать перевод, спрашивать слово
defineProps<{ type: ExerciseType; label: string }>()
const content = defineModel<PairsContent>({ required: true })
const patch = usePatch(content)
</script>

<template>
  <label class="flex items-center gap-2 text-body-medium text-on-surface-variant">
    <input type="checkbox" :checked="!!content.reverse" @change="patch({ reverse: ($event.target as HTMLInputElement).checked })" />
    {{ label }}
  </label>
</template>
