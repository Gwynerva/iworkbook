<script setup lang="ts">
// Пары «Соответствия»: в каждой строке левый и правый элемент — текст, картинка или и то и другое.
// Последняя строка всегда пустая: начните в ней печатать — появится новая пара.
import type { ExerciseType } from '#shared/exercise'
import type { MatchingContent, MatchItem } from '#shared/blocks/types'

defineProps<{ type: ExerciseType }>()
const content = defineModel<MatchingContent>({ required: true })

type Side = 'left' | 'right'
const rows = computed(() => [...(content.value.pairs ?? []), { left: {}, right: {} } as { left: MatchItem; right: MatchItem }])
const picking = ref<{ row: number; side: Side } | null>(null)

function patch(row: number, side: Side, part: MatchItem) {
  const pairs = rows.value.map((p) => ({ left: { ...p.left }, right: { ...p.right } }))
  pairs[row]![side] = { ...pairs[row]![side], ...part }
  // Пустая последняя строка в содержимое не попадает
  const last = pairs.at(-1)!
  if (![last.left, last.right].some((i) => i.text || i.fileId)) pairs.pop()
  content.value = { ...content.value, pairs }
}
function remove(row: number) {
  picking.value = null
  content.value = { ...content.value, pairs: (content.value.pairs ?? []).filter((_, i) => i !== row) }
}
function pick(file: { id: string }) {
  if (picking.value) patch(picking.value.row, picking.value.side, { fileId: file.id })
  picking.value = null
}
const SIDES: { side: Side; placeholder: string }[] = [{ side: 'left', placeholder: 'Слева' }, { side: 'right', placeholder: 'Справа — пара' }]
</script>

<template>
  <div class="space-y-2">
    <div v-for="(p, row) in rows" :key="row" class="space-y-2">
      <div class="flex items-start gap-2">
        <span class="mt-2.5 w-5 shrink-0 text-right text-label-large text-on-surface-variant tabular-nums">{{ row + 1 }}</span>
        <div v-for="s in SIDES" :key="s.side" class="min-w-0 flex-1 space-y-1">
          <div class="flex items-center gap-1">
            <input :value="p[s.side].text || ''" class="input min-w-0 flex-1" :placeholder="s.placeholder" @input="patch(row, s.side, { text: ($event.target as HTMLInputElement).value })" />
            <button type="button" class="icon-btn shrink-0" :aria-pressed="picking?.row === row && picking.side === s.side" :title="p[s.side].fileId ? 'Заменить картинку' : 'Добавить картинку'" :aria-label="p[s.side].fileId ? 'Заменить картинку' : 'Добавить картинку'" @click="picking = picking?.row === row && picking.side === s.side ? null : { row, side: s.side }"><MaterialIcon name="image" /></button>
          </div>
          <div v-if="p[s.side].fileId" class="flex items-start gap-1">
            <img :src="`/files/${p[s.side].fileId}`" alt="" class="max-h-24 max-w-full rounded-xs border border-outline-variant object-contain" />
            <button type="button" class="icon-btn shrink-0" title="Убрать картинку" aria-label="Убрать картинку" @click="patch(row, s.side, { fileId: '' })"><MaterialIcon name="close" /></button>
          </div>
        </div>
        <button type="button" class="icon-btn shrink-0 hover:!text-error" :class="{ invisible: row === rows.length - 1 }" title="Удалить пару" aria-label="Удалить пару" @click="remove(row)"><MaterialIcon name="delete" /></button>
      </div>
      <FilePicker v-if="picking?.row === row" images-only @pick="pick" />
    </div>
  </div>
</template>
