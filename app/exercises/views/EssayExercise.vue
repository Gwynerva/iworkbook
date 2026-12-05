<script setup lang="ts">
import { exerciseViewEmits, exerciseViewProps } from '../view'
import { countWords, ESSAY_KEY } from '#shared/exercise'

const props = defineProps(exerciseViewProps)
const emit = defineEmits(exerciseViewEmits)

const area = ref<HTMLTextAreaElement>()
const text = ref(String(props.answers?.[ESSAY_KEY] ?? ''))
// Правки другого участника приходят сразу; свои, ещё не подтверждённые сервером, комната не даёт перезаписать
watch(
  () => props.answers?.[ESSAY_KEY],
  (v) => {
    const remote = String(v ?? '')
    // пробелы без текста хранятся как пустой ответ — не стираем их у печатающего
    if (remote === text.value || (!remote && !text.value.trim())) return
    text.value = remote
    nextTick(resize)
  },
)

// Отправка после паузы в наборе — общий debounce комнаты
function onInput() {
  resize()
  emit('answer', ESSAY_KEY, text.value.trim() ? text.value : null)
}

function resize() {
  const el = area.value
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${el.scrollHeight + 2}px`
}

onMounted(resize)

const words = computed(() => countWords(text.value))
</script>

<template>
  <div class="space-y-2">
    <p v-if="doc.prompt" class="whitespace-pre-wrap"><ExerciseText :doc="doc" field="prompt" :highlights="highlights" :highlighter="highlighter" @highlight="(from, to, color) => emit('highlight', from, to, color)" /></p>
    <textarea data-presence-field="0"
      ref="area"
      v-model="text"
      rows="4"
      :readonly="!interactive"
      :data-key="ESSAY_KEY"
      class="input-area resize-none overflow-hidden !text-lg leading-relaxed"
      placeholder="Ваш ответ"
      v-bind="{ ...NO_SUGGEST, autocapitalize: 'sentences' }"
      @input="onInput"
    />
    <p class="text-body-small" :class="doc.minWords && words < doc.minWords ? 'text-warning' : 'text-on-surface-variant'">
      Слов: {{ words }}<template v-if="doc.minWords"> из {{ doc.minWords }}</template>
    </p>
  </div>
</template>
