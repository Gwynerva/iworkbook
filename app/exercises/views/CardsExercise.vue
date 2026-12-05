<script setup lang="ts">
import { exerciseViewEmits, exerciseViewProps } from '../view'

// Флеш-карточки: щелчок переворачивает карточку, «Знаю / Не знаю» отмечает её и переходит к следующей
const props = defineProps(exerciseViewProps)
const emit = defineEmits(exerciseViewEmits)
const highlight = (from: number, to: number, color: string | null) => emit('highlight', from, to, color)

const pairs = computed(() => props.doc.pairs ?? [])
const onlyUnknown = ref(false)
const backFirst = ref(false)
const order = ref<number[]>([])
const pos = ref(0)
const flipped = ref(false)

function reset(shuffle = false) {
  const idx = pairs.value.map((_, i) => i).filter((i) => !onlyUnknown.value || props.answers?.[pairs.value[i]!.key] !== 'known')
  if (shuffle) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[idx[i], idx[j]] = [idx[j]!, idx[i]!]
    }
  }
  order.value = idx
  pos.value = 0
  flipped.value = false
}

// Колоду пересобираем, только если изменился сам набор карточек, а не пришло новое состояние с сервера
watch(() => `${pairs.value.map((p) => p.key).join('|')}|${onlyUnknown.value}`, () => reset(), { immediate: true })

const card = computed(() => pairs.value[order.value[pos.value] ?? -1])
const known = computed(() => pairs.value.filter((p) => props.answers?.[p.key] === 'known').length)

function go(d: number) {
  pos.value = (pos.value + d + order.value.length) % Math.max(1, order.value.length)
  flipped.value = false
}

function mark(v: 'known' | 'unknown') {
  if (!card.value) return
  emit('answer', card.value.key, props.answers?.[card.value.key] === v ? null : v)
  go(1)
}
</script>

<template>
  <div v-if="!interactive" class="space-y-2">
    <div v-for="p in pairs" :key="p.key" class="flex flex-wrap items-center gap-3 rounded-md border border-outline-variant px-4 py-3"><span>{{ answers?.[p.key] === 'known' ? '✓' : answers?.[p.key] === 'unknown' ? '?' : '○' }}</span><span class="flex-1"><ExerciseText :doc="doc" :field="`front:${p.key}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" /></span><span class="flex-1"><ExerciseText :doc="doc" :field="`back:${p.key}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" /></span></div>
  </div>
  <div v-else class="space-y-3">
    <div class="flex flex-wrap items-center gap-x-4 gap-y-2 text-body-medium">
      <span class="w-full text-on-surface-variant sm:w-auto">Знаю: {{ known }} из {{ pairs.length }}</span>
      <label class="flex items-center gap-1.5 sm:ml-auto">
        <input v-model="onlyUnknown" type="checkbox" />
        только невыученные
      </label>
      <label class="flex items-center gap-1.5">
        <input v-model="backFirst" type="checkbox" />
        сначала перевод
      </label>
      <button type="button" class="btn-outlined btn-sm ml-auto sm:ml-0" @click="reset(true)">Перемешать</button>
    </div>

    <div v-if="card" class="flex flex-col items-center gap-3">
      <button
        type="button"
        class="state-layer flex min-h-40 w-full max-w-md items-center justify-center rounded-lg border px-6 py-8 text-center text-headline-small transition-colors"
        :class="[
          flipped ? 'border-transparent bg-secondary-container text-on-secondary-container' : 'border-outline-variant bg-surface-container-lowest text-on-surface',
          answers?.[card.key] === 'known' ? 'ring-2 ring-success/50' : answers?.[card.key] === 'unknown' ? 'ring-2 ring-warning/50' : '',
        ]"
        :data-key="card.key"
        @click="!highlighter && (flipped = !flipped)"
      >
        <ExerciseText :doc="doc" :field="`${flipped !== backFirst ? 'back' : 'front'}:${card.key}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" />
      </button>
      <p class="text-body-small text-on-surface-variant">{{ pos + 1 }} / {{ order.length }} · нажмите на карточку, чтобы перевернуть</p>
      <div class="flex items-center gap-2">
        <button type="button" class="icon-btn-outlined" title="Предыдущая карточка" aria-label="Предыдущая карточка" @click="go(-1)"><MaterialIcon name="chevron" class="rotate-180" /></button>
        <button type="button" class="btn-tonal !bg-warning-container !text-on-warning-container" :data-key="card.key" :disabled="!!highlighter" @click="mark('unknown')">Не знаю</button>
        <button type="button" class="btn-tonal !bg-success-container !text-on-success-container" :data-key="card.key" :disabled="!!highlighter" @click="mark('known')">Знаю</button>
        <button type="button" class="icon-btn-outlined" title="Следующая карточка" aria-label="Следующая карточка" @click="go(1)"><MaterialIcon name="chevron" /></button>
      </div>
    </div>
    <p v-else class="py-6 text-center text-on-surface-variant">
      {{ onlyUnknown ? 'Все карточки выучены!' : 'Карточек нет' }}
    </p>

    <details class="group text-body-medium">
      <summary class="state-layer -ml-2 inline-flex h-9 list-none items-center gap-1 rounded-full pr-3 pl-2 text-label-large text-on-surface-variant [&::-webkit-details-marker]:hidden"><MaterialIcon name="expand" class="row-chevron -rotate-90 group-open:rotate-0" />Все карточки</summary>
      <ul class="mt-2 divide-y divide-outline-variant">
        <li v-for="p in pairs" :key="p.key" class="flex items-center gap-3 py-2">
          <span class="w-4">{{ answers?.[p.key] === 'known' ? '✓' : answers?.[p.key] === 'unknown' ? '?' : '' }}</span>
          <span class="flex-1"><ExerciseText :doc="doc" :field="`front:${p.key}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" /></span>
          <span class="flex-1 text-on-surface-variant"><ExerciseText :doc="doc" :field="`back:${p.key}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" /></span>
        </li>
      </ul>
    </details>
  </div>
</template>
