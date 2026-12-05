<script setup lang="ts">
import type { ExerciseType } from '#shared/exercise'
import type { EssayContent } from '#shared/blocks/types'

defineProps<{ type: ExerciseType }>()
const content = defineModel<EssayContent>({ required: true })
const patch = usePatch(content)
</script>

<template>
  <label class="flex items-center gap-2 text-body-medium text-on-surface-variant">
    Минимум слов:
    <input
      type="number" min="0" :value="content.minWords || ''" class="input-sm !w-28" placeholder="не задан"
      @input="patch({ minWords: Number(($event.target as HTMLInputElement).value) || 0 })"
    />
  </label>
</template>
