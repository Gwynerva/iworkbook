<script setup lang="ts">
import type { ExerciseType } from '#shared/exercise'
import { parseExercise, PUNCT_MARKS, punctuationMarks, slotNumber } from '#shared/exercise'
import type { PunctuationContent } from '#shared/blocks/types'

// Какие знаки расставляет ученик, нумерация промежутков и выбор, какие из них ученику не показывать
const props = defineProps<{ type: ExerciseType }>()
const content = defineModel<PunctuationContent>({ required: true })
const patch = usePatch(content)

const marks = computed(() => punctuationMarks(content.value))
function toggleMark(mark: string) {
  const next = marks.value.includes(mark) ? marks.value.filter((m) => m !== mark) : [...marks.value, mark]
  // Хотя бы один знак должен остаться; места для знаков от набора не зависят, но ключи мест в начале строки — да
  if (next.length) patch({ marks: PUNCT_MARKS.filter((m) => next.includes(m)) })
}

/** Все места текста и знак, который должен стоять в каждом */
const all = computed(() => parseExercise(props.type, { ...content.value, disabledSlots: [] }))
function toggleSlot(key: string) {
  const disabled = new Set(content.value.disabledSlots ?? [])
  if (disabled.has(key)) disabled.delete(key)
  else disabled.add(key)
  patch({ disabledSlots: [...disabled] })
}
/** Оставить ученику только те места, где знак действительно нужен, — или вернуть все */
function onlyNeeded(on: boolean) {
  patch({ disabledSlots: on ? all.value.doc.keys.filter((k) => !all.value.key[k]) : [] })
}
</script>

<template>
  <div class="space-y-3 text-body-medium">
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="mr-1 text-on-surface-variant">Ученик расставляет:</span>
      <button v-for="m in PUNCT_MARKS" :key="m" type="button" :aria-pressed="marks.includes(m)" :class="marks.includes(m) ? 'chip-selected' : 'chip'" class="min-w-9 justify-center font-bold" @click="toggleMark(m)">{{ m }}</button>
    </div>
    <label class="flex items-center gap-2"><input type="checkbox" :checked="!!content.numbered" @change="patch({ numbered: ($event.target as HTMLInputElement).checked })" /> Нумеровать промежутки</label>
    <div v-if="content.numbered && all.doc.keys.length">
      <p class="mb-1 text-on-surface-variant">Номер промежутка и знак, который в нём стоит. Нажмите, чтобы убрать промежуток у ученика или вернуть:</p>
      <div class="flex flex-wrap gap-1">
        <button
          v-for="key in all.doc.keys" :key="key" type="button" class="state-layer h-8 min-w-8 rounded-sm border px-1.5 text-label-large"
          :class="content.disabledSlots?.includes(key) ? 'border-outline-variant text-on-surface/38 line-through' : 'border-transparent bg-secondary-container text-on-secondary-container'"
          :aria-pressed="!content.disabledSlots?.includes(key)" :title="all.key[key] ? `Правильный знак: ${all.key[key]}` : 'Знак не нужен'" @click="toggleSlot(key)"
        >{{ slotNumber(key) ?? '↵' }}<b v-if="all.key[key]" class="ml-1">{{ all.key[key] }}</b></button>
      </div>
      <div class="mt-2 flex flex-wrap gap-2">
        <button type="button" class="btn-text btn-sm" @click="onlyNeeded(true)">Оставить только места со знаками</button>
        <button type="button" class="btn-text btn-sm" @click="onlyNeeded(false)">Вернуть все</button>
      </div>
    </div>
  </div>
</template>
