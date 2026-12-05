<script setup lang="ts">
// «Соответствие»: два столбца, ученик соединяет элемент слева с парой справа.
// Нажать на элемент, затем на его пару в другом столбце; нажатие на уже соединённый элемент разрывает связь.
import { shownValue, useExerciseTips, type ExerciseViewEmits, type ExerciseViewProps } from '../view'
import type { MatchSide } from '#shared/exercise'
import { verdictClass } from '~/utils/verdicts'

const props = defineProps<ExerciseViewProps>()
const emit = defineEmits<ExerciseViewEmits>()
const highlight = (from: number, to: number, color: string | null) => emit('highlight', from, to, color)

const left = computed(() => props.doc.match?.left ?? [])
const right = computed(() => props.doc.match?.right ?? [])

/** С чем соединён элемент слева */
function linked(leftId: string): string | undefined {
  const a = shownValue(props, leftId)
  return typeof a === 'string' ? a : undefined
}
function ownerOf(rightId: string) {
  return left.value.find((l) => linked(l.id) === rightId)?.id
}
function canAnswer(_leftId: string) { return !!props.interactive }

/** Выбранный элемент, ждущий пару: из левого или из правого столбца */
const selected = ref<{ side: 'left' | 'right'; id: string } | null>(null)
watch(() => props.interactive, () => { selected.value = null })

function link(leftId: string, rightId: string) {
  selected.value = null
  if (!canAnswer(leftId)) return
  // Пара у каждого элемента одна: прежняя связь правого элемента снимается
  const previous = ownerOf(rightId)
  if (previous && previous !== leftId) {
    if (!canAnswer(previous)) return
    emit('answer', previous, null)
  }
  emit('answer', leftId, rightId)
}
function clickLeft(id: string) {
  if (!canAnswer(id)) return
  if (selected.value?.side === 'right') link(id, selected.value.id)
  else if (linked(id)) emit('answer', id, null)
  else selected.value = selected.value?.id === id ? null : { side: 'left', id }
}
function clickRight(id: string) {
  if (!props.interactive) return
  const owner = ownerOf(id)
  if (selected.value?.side === 'left') link(selected.value.id, id)
  else if (owner) { if (canAnswer(owner)) emit('answer', owner, null) }
  else selected.value = selected.value?.id === id ? null : { side: 'right', id }
}

function cardClass(side: 'left' | 'right', item: MatchSide) {
  const key = side === 'left' ? item.id : ownerOf(item.id)
  const v = key ? props.verdicts?.[key] : undefined
  const on = selected.value?.side === side && selected.value.id === item.id
  return ['table-card', v ? verdictClass(v) : 'ring-1 ring-outline', on ? 'bg-secondary-container' : v ? '' : props.interactive ? 'choosable' : 'bg-surface-container-lowest']
}

// ---------- линии ----------
const box = ref<HTMLElement>()
const lines = ref<{ key: string; x1: number; y1: number; x2: number; y2: number }[]>([])
function measure() {
  const el = box.value
  if (!el) return
  const base = el.getBoundingClientRect()
  // Тетрадь может быть увеличена (zoom): координаты линий — в собственных пикселях блока
  const scale = el.offsetWidth ? base.width / el.offsetWidth : 1
  const at = (v: number) => v / (scale || 1)
  lines.value = left.value.flatMap((l) => {
    const r = linked(l.id)
    const a = r && el.querySelector(`[data-left="${l.id}"]`)?.getBoundingClientRect()
    const b = r && el.querySelector(`[data-right="${r}"]`)?.getBoundingClientRect()
    if (!a || !b) return []
    return [{ key: l.id, x1: at(a.right - base.left), y1: at(a.top + a.height / 2 - base.top), x2: at(b.left - base.left), y2: at(b.top + b.height / 2 - base.top) }]
  })
}
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(measure)
  if (box.value) observer.observe(box.value)
  measure()
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => [JSON.stringify(props.answers ?? {}), JSON.stringify(props.showKey ?? {}), props.doc], () => nextTick(measure))

useExerciseTips(props, canAnswer)
</script>

<template>
  <div ref="box" class="matching relative grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-x-10 sm:gap-x-16">
    <svg class="pointer-events-none absolute inset-0 size-full overflow-visible" aria-hidden="true">
      <line v-for="l in lines" :key="l.key" :x1="l.x1" :y1="l.y1" :x2="l.x2" :y2="l.y2" class="matching-line" :class="verdictClass(verdicts?.[l.key])" />
    </svg>
    <div class="flex flex-col gap-2">
      <VerdictAnchor v-for="item in left" :key="item.id" :k="item.id">
        <button type="button" class="matching-card" :class="cardClass('left', item)" :data-left="item.id" :data-key="item.id" :aria-pressed="selected?.id === item.id" @click="clickLeft(item.id)">
          <img v-if="item.fileId" :src="`/files/${item.fileId}`" alt="" class="max-h-32 max-w-full rounded-xs object-contain" @load="measure" />
          <ExerciseText v-if="item.text" :doc="doc" :field="`match:${item.id}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" />
        </button>
      </VerdictAnchor>
    </div>
    <div class="flex flex-col gap-2">
      <button v-for="item in right" :key="item.id" type="button" class="matching-card" :class="cardClass('right', item)" :data-right="item.id" :aria-pressed="selected?.id === item.id" @click="clickRight(item.id)">
        <img v-if="item.fileId" :src="`/files/${item.fileId}`" alt="" class="max-h-32 max-w-full rounded-xs object-contain" @load="measure" />
        <ExerciseText v-if="item.text" :doc="doc" :field="`match:${item.id}`" :highlights="highlights" :highlighter="highlighter" @highlight="highlight" />
      </button>
    </div>
  </div>
</template>
