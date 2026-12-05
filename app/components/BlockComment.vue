<script setup lang="ts">
// Комментарий учителя к заданию. Ученик видит текст; учитель пишет и правит его прямо в тетради ученика.
// Сохраняется при выходе из поля; пустой текст убирает комментарий.
const props = defineProps<{ text?: string; editable?: boolean }>()
const emit = defineEmits<{ save: [text: string] }>()

const editing = ref(false)
const draft = ref('')
const field = ref<HTMLTextAreaElement>()

async function open() {
  draft.value = props.text ?? ''
  editing.value = true
  await nextTick()
  field.value?.focus()
}
function commit() {
  if (!editing.value) return
  editing.value = false
  const value = draft.value.trim()
  if (value !== (props.text ?? '')) emit('save', value)
}
</script>

<template>
  <div>
    <div v-if="editing" class="rounded-md bg-tertiary-container p-2">
      <textarea
        ref="field" v-model="draft" rows="2" maxlength="2000" class="input-area !bg-surface" placeholder="Комментарий ученику к этому заданию"
        aria-label="Комментарий ученику" @blur="commit" @keydown.esc.stop.prevent="editing = false" @keydown.ctrl.enter.prevent="commit"
      />
    </div>
    <div v-else-if="text" class="flex items-start gap-2 rounded-md bg-tertiary-container px-4 py-3 text-body-medium text-on-tertiary-container">
      <MaterialIcon name="comment" class="mt-0.5 !size-5 shrink-0" />
      <p class="min-w-0 flex-1 whitespace-pre-wrap"><span class="sr-only">Комментарий учителя: </span>{{ text }}</p>
      <button v-if="editable" type="button" class="icon-btn -my-2 -mr-2" title="Изменить комментарий" aria-label="Изменить комментарий" @click="open"><MaterialIcon name="edit" /></button>
    </div>
    <button v-else-if="editable" type="button" class="btn-text btn-sm -ml-3" @click="open"><MaterialIcon name="comment" />Комментарий ученику</button>
  </div>
</template>
