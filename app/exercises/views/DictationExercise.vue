<script setup lang="ts">
import { useExerciseTips, exerciseViewEmits, exerciseViewProps } from '../view'
import { verdictClass } from '~/utils/verdicts'

// Диктант: ученик видит одну сторону пары и пишет другую. Enter — к следующему слову.
const props = defineProps(exerciseViewProps)
const emit = defineEmits(exerciseViewEmits)
const highlight = (from: number, to: number, color: string | null) => emit('highlight', from, to, color)

const list = ref<HTMLElement>()

function value(key: string) {
  const a = props.answers?.[key]
  if (typeof a === 'string') return a
  const e = props.showKey?.[key]
  return Array.isArray(e) ? e.join(' / ') : ''
}

function onInput(key: string, e: Event) {
  const v = (e.target as HTMLInputElement).value
  emit('answer', key, v.trim() ? v : null)
}

// Попап проверки: наведение, фокус или касание закрытого поля
const { tipFocus } = useExerciseTips(props, () => !!props.interactive)

function next(e: KeyboardEvent) {
  const inputs = [...(list.value?.querySelectorAll('input') ?? [])]
  inputs[inputs.indexOf(e.target as HTMLInputElement) + 1]?.focus()
}
</script>

<template>
  <ol ref="list" class="space-y-2">
    <li v-for="(p, i) in doc.pairs" :key="p.key" class="flex flex-wrap items-center gap-x-3 gap-y-1">
      <span class="w-6 text-right text-body-medium text-on-surface-variant tabular-nums">{{ i + 1 }}.</span>
      <span class="min-w-32 flex-1 text-lg"><ExerciseText :doc="doc" :field="`front:${p.key}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" /></span>
      <VerdictAnchor :k="p.key" class="flex-1">
        <input
          :value="value(p.key)"
          :readonly="!interactive"
          :data-key="p.key" :data-presence-field="i"
          class="dictation-input"
          :class="verdictClass(verdicts?.[p.key])"
          v-bind="NO_SUGGEST"
          enterkeyhint="next"
          @input="onInput(p.key, $event)"
          @keydown.enter.prevent="next"
          @focus="tipFocus(p.key, true)"
          @blur="tipFocus(p.key, false)"
        />
      </VerdictAnchor>
    </li>
  </ol>
</template>
