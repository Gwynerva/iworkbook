<script setup lang="ts">
import type { FillTableContent, FillCell } from '#shared/blocks/types'
const content = defineModel<FillTableContent>({ required: true })
const rows = computed(() => content.value.rows ?? [])
const selected = ref({ row: 0, col: 0 })
const cell = (): FillCell => ({ id: 'c-' + crypto.randomUUID(), text: '' })
function save(next: FillCell[][]) {
  content.value = { ...content.value, rows: next }
  selected.value = { row: Math.min(selected.value.row, next.length-1), col: Math.min(selected.value.col, next[0]!.length-1) }
}
function addRow() {
  const next = rows.value.slice()
  next.splice(selected.value.row+1, 0, next[0]!.map(cell))
  save(next)
}
function addColumn() {
  save(rows.value.map(row => row.toSpliced(selected.value.col+1, 0, cell())))
}
function setText(r: number,c: number,text: string) {
  const next = rows.value.slice()
  next[r] = next[r]!.toSpliced(c,1,{ ...next[r]![c]!, text })
  save(next)
}
</script>
<template>
  <div class="space-y-2">
    <div class="flex flex-wrap gap-1">
      <button type="button" class="btn-tonal btn-sm" @click="addRow">Добавить строку</button>
      <button type="button" class="btn-tonal btn-sm" @click="addColumn">Добавить столбец</button>
      <button type="button" class="btn-text btn-sm" :disabled="rows.length <= 1" @click="save(rows.filter((_,i) => i !== selected.row))">Удалить строку {{ selected.row+1 }}</button>
      <button type="button" class="btn-text btn-sm" :disabled="(rows[0]?.length ?? 0) <= 1" @click="save(rows.map(row => row.toSpliced(selected.col,1)))">Удалить столбец {{ selected.col+1 }}</button>
    </div>
    <div class="fill-grid-scroll"><table class="fill-grid"><tbody>
      <tr v-for="(row,r) in rows" :key="row[0]!.id"><td v-for="(entry,c) in row" :key="entry.id">
        <textarea class="input-area w-full" rows="2" placeholder="Ответ ученика" :aria-label="'Строка '+(r+1)+', столбец '+(c+1)" :value="entry.text" @focus="selected={row:r,col:c}" @input="setText(r,c,($event.target as HTMLTextAreaElement).value)" />
      </td></tr>
    </tbody></table></div>
  </div>
</template>
