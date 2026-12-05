<script setup lang="ts">
import { shownValue, useExerciseTips, type ExerciseViewEmits, type ExerciseViewProps } from '../view'
import { verdictClass } from '~/utils/verdicts'

const props = defineProps<ExerciseViewProps>()
const emit = defineEmits<ExerciseViewEmits>()
const highlight = (from: number, to: number, color: string | null) => emit('highlight', from, to, color)

// Карточку можно перетащить мышью или выбрать щелчком, а потом щёлкнуть по столбцу — так удобнее на телефоне
const selected = ref<string | null>(null)

function columnOf(key: string): number | undefined {
  const a = shownValue(props, key)
  return typeof a === 'number' ? a : undefined
}

const pool = computed(() => (props.doc.cards ?? []).filter((c) => columnOf(c.key) === undefined))
const inColumn = (col: number) => (props.doc.cards ?? []).filter((c) => columnOf(c.key) === col)

function place(key: string, col: number | null) {
  selected.value = null
  if (props.interactive) emit('answer', key, col)
}

function clickCard(key: string) {
  if (!props.interactive) return
  if (columnOf(key) !== undefined) place(key, null)
  else selected.value = selected.value === key ? null : key
}

function clickColumn(col: number) {
  if (selected.value) place(selected.value, col)
}

function onDrop(e: DragEvent, col: number | null) {
  const key = e.dataTransfer?.getData('text/plain')
  if (key) place(key, col)
}

function cardClass(key: string) {
  const v = props.verdicts?.[key]
  return [
    'table-card',
    v ? verdictClass(v) : 'ring-1 ring-outline',
    selected.value === key ? 'bg-secondary-container' : v ? '' : props.interactive ? 'choosable' : 'bg-surface-container-lowest',
    props.interactive ? 'cursor-grab' : '',
  ]
}

// Попап проверки: наведение мышью или касание карточки, когда её нельзя переложить
useExerciseTips(props, () => !!props.interactive)
</script>

<template>
  <div class="space-y-3">
    <div
      v-if="pool.length || interactive"
      class="flex min-h-12 flex-wrap gap-2 rounded-md bg-surface-container p-2"
      @dragover.prevent
      @drop.prevent="onDrop($event, null)"
    >
      <VerdictAnchor v-for="c in pool" :key="c.key" :k="c.key"><button
        type="button"
        class="rounded-sm px-2.5 py-1"
        :class="cardClass(c.key)"
        :draggable="interactive"
        :data-key="c.key"
        @dragstart="$event.dataTransfer?.setData('text/plain', c.key)"
        @click="clickCard(c.key)"
      >
        <ExerciseText :doc="doc" :field="`card:${c.key}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" />
      </button></VerdictAnchor>
      <span v-if="!pool.length" class="self-center px-1 text-body-medium text-on-surface-variant">Все слова разложены</span>
    </div>

    <div class="table-columns grid gap-2" :style="{ '--cols': Math.max(1, doc.columns?.length ?? 1) }">
      <div
        v-for="(title, col) in doc.columns"
        :key="col"
        class="flex min-h-28 flex-col rounded-md border border-outline-variant"
        :class="{ 'cursor-pointer border-primary bg-secondary-container/50': selected }"
        @dragover.prevent
        @drop.prevent="onDrop($event, col)"
        @click.self="clickColumn(col)"
      >
        <!-- заголовок столбца — кнопка «положить сюда» для клавиатуры, пока выбрана карточка -->
        <div
          class="rounded-t-md border-b border-outline-variant bg-surface-container-low px-2 py-2 text-center font-medium"
          :role="selected ? 'button' : undefined" :tabindex="selected ? 0 : undefined"
          @click="clickColumn(col)" @keydown.enter.space.prevent="clickColumn(col)"
        >
          <ExerciseText :doc="doc" :field="`column:${col}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" />
        </div>
        <div class="flex flex-1 flex-wrap content-start gap-1.5 p-2" @click.self="clickColumn(col)">
          <VerdictAnchor v-for="c in inColumn(col)" :key="c.key" :k="c.key">
            <button
              type="button"
              class="rounded-sm px-2 py-0.5"
              :class="cardClass(c.key)"
              :draggable="interactive"
              :data-key="c.key"
              @dragstart="$event.dataTransfer?.setData('text/plain', c.key)"
              @click="clickCard(c.key)"
            >
              <ExerciseText :doc="doc" :field="`card:${c.key}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" />
            </button>
          </VerdictAnchor>
        </div>
      </div>
    </div>
  </div>
</template>
