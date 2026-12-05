<script setup lang="ts">
// Печать выбранных блоков; в окне печати браузера можно сохранить PDF
const props = defineProps<{ workbookId: string; blockIds: string[]; compact?: boolean }>()

const open = ref(false)
const ORIENTATIONS: { value: 'portrait' | 'landscape'; label: string }[] = [{ value: 'portrait', label: 'Вертикальная' }, { value: 'landscape', label: 'Горизонтальная' }]
const orientation = ref<'portrait' | 'landscape'>('portrait')
const margin = ref(2)

function query(answers: boolean) {
  const q = new URLSearchParams()
  if (answers) q.set('answers', '1')
  if (props.blockIds.length) q.set('blocks', props.blockIds.join(','))
  q.set('orientation', orientation.value)
  q.set('margin', String(Math.max(0.5, Math.min(5, margin.value || 2))))
  const s = q.toString()
  return s ? `?${s}` : ''
}

</script>

<template>
  <UiPopover v-if="blockIds.length" v-model:open="open" label="Печать или PDF" content-class="w-64 !p-0">
    <template #trigger>
      <button type="button" :class="compact ? 'icon-btn' : 'btn-text btn-sm'" title="Печать или PDF" aria-label="Печать или PDF">
        <MaterialIcon name="print" /><template v-if="!compact">Печать</template>
      </button>
    </template>
    <div class="grid grid-cols-2 gap-3 p-4">
      <div class="col-span-2"><span class="field-label">Ориентация</span><UiSelect v-model="orientation" :options="ORIENTATIONS" label="Ориентация" /></div>
      <label class="col-span-2"><span class="field-label">Поля, см</span><input v-model.number="margin" type="number" min="0.5" max="5" step="0.1" class="input-sm" /></label>
    </div>
    <div class="border-t border-outline-variant py-2">
      <a :href="`/print/${workbookId}${query(false)}`" target="_blank" class="menu-item" @click="open = false"><MaterialIcon name="person" />Для ученика</a>
      <a :href="`/print/${workbookId}${query(true)}`" target="_blank" class="menu-item" @click="open = false"><MaterialIcon name="checklist" />С ответами</a>
    </div>
  </UiPopover>
</template>
