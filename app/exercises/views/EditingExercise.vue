<script setup lang="ts">
import { exerciseViewEmits, exerciseViewProps } from '../view'
import { countWords } from '#shared/exercise'
import { writingPreview } from '~/utils/writingEditor'
import { writingText } from '#shared/text'
const props = defineProps(exerciseViewProps), emit = defineEmits(exerciseViewEmits)
const html = computed(() => String(props.answers?.a ?? props.doc.initialHtml ?? ''))
</script>
<template>
  <div class="space-y-2" data-key="a" data-presence-field="0">
    <template v-if="highlighter">
      <p class="field-label">Исходный текст</p>
      <TheoryContent :html="writingPreview(doc.initialHtml ?? '')" :highlighter="highlighter" :highlights="highlights" @highlight="(f,t,c) => emit('highlight',f,t,c)" />
    </template>
    <WritingField v-else-if="interactive" label="Редактируемый текст" :model-value="html" @update:model-value="emit('answer','a',$event)" />
    <WritingPreview v-else :html="html" />
    <p v-if="!highlighter" class="text-body-small text-on-surface-variant print:hidden">Слов: {{ countWords(writingText(html)) }}</p>
  </div>
</template>
