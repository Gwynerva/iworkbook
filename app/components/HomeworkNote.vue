<script setup lang="ts">
/** Заметка учителя в ДЗ: поле растёт по высоте вместе с текстом, без прокрутки. Сохраняется при выходе из поля. */
const props = defineProps<{ value: string; maxlength?: number }>()
const emit = defineEmits<{ save: [text: string] }>()
const field = ref<HTMLTextAreaElement>()
function fit() {
  const el = field.value
  // У скрытого поля (свёрнутая дата, другая вкладка) высоты нет: подгоним, когда оно появится
  if (!el || !el.offsetParent) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight}px`
}
let observer: ResizeObserver | undefined
onMounted(() => {
  fit()
  // Срабатывает и при появлении поля на экране, и при смене ширины панели
  observer = new ResizeObserver(fit)
  if (field.value) observer.observe(field.value)
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => props.value, () => nextTick(fit))
</script>

<template>
  <label class="block rounded-md bg-warning-container px-4 py-3 text-body-medium">
    <span class="text-label-medium font-medium text-on-warning-container">Заметка себе</span>
    <textarea
      ref="field" :value="value" rows="1" :maxlength="maxlength"
      class="mt-1 block w-full resize-none overflow-hidden bg-transparent text-on-warning-container outline-none"
      @input="fit" @change="emit('save', ($event.target as HTMLTextAreaElement).value)"
    />
  </label>
</template>
