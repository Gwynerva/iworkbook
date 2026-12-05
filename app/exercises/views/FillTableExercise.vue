<script setup lang="ts">
import type { Editor } from '@tiptap/core'
import { exerciseViewEmits, exerciseViewProps } from '../view'
import { htmlText } from '#shared/text'
const props = defineProps(exerciseViewProps), emit = defineEmits(exerciseViewEmits)
const active = ref(''), editor = shallowRef<Editor>()
const fields = computed(() => new Map(props.doc.keys.map((key,i) => [key,i])))
watch(() => [props.interactive, fields.value.has(active.value)], () => {
  if (!props.interactive || !fields.value.has(active.value)) { active.value = ''; editor.value = undefined }
})
function select(id: string) {
  if (active.value !== id) { active.value=id; editor.value=undefined }
}
function update(id: string, html: string) {
  emit('answer',id,htmlText(html) ? html : null)
}
</script>
<template>
  <div class="min-w-0 space-y-2">
    <WritingToolbar v-if="interactive && active" :editor="editor" />
    <div class="fill-grid-scroll"><table class="fill-grid"><tbody>
      <tr v-for="(row,r) in doc.rows" :key="row[0]!.id">
        <td v-for="(cell,c) in row" :key="cell.id" :data-key="cell.id" :data-presence-field="fields.get(cell.id)">
          <ExerciseText v-if="cell.text.trim()" class="whitespace-pre-wrap" :doc="doc" :field="cell.id" :highlighter="highlighter" :highlights="highlights" @highlight="(f,t,c) => emit('highlight',f,t,c)" />
          <WritingField v-else-if="interactive && active === cell.id" external-toolbar autofocus :label="'Строка '+(r+1)+', столбец '+(c+1)" :model-value="String(answers?.[cell.id] ?? '')" @ready="editor=$event" @update:model-value="update(cell.id,$event)" />
          <div v-else class="min-h-12 rounded-sm p-2" :class="interactive ? 'cursor-text bg-surface' : ''" :role="interactive ? 'button' : undefined" :tabindex="interactive ? 0 : undefined" :aria-label="interactive ? 'Редактировать: строка '+(r+1)+', столбец '+(c+1) : undefined" @click="interactive && select(cell.id)" @keydown.enter.space.self.prevent="interactive && select(cell.id)">
            <WritingPreview v-if="answers?.[cell.id]" :html="String(answers[cell.id])" /><span v-else-if="interactive" class="text-body-small text-on-surface-variant">Ваш ответ</span>
          </div>
        </td>
      </tr>
    </tbody></table></div>
  </div>
</template>
