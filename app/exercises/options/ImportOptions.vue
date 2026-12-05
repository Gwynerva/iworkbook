<script setup lang="ts">
// «Вставить готовый текст»: текст с уд__рать или (пол)яблока превращается в разметку упражнения
import type { ExerciseBase } from '#shared/blocks/types'
import ImportHelper from './ImportHelper.vue'

defineProps<{ type: 'gaps' | 'brackets' }>()
const content = defineModel<ExerciseBase>({ required: true })
const importing = ref(false)

function apply(text: string) {
  const current = content.value.text?.trim()
  content.value = { ...content.value, text: current ? `${current}\n${text}` : text }
  importing.value = false
}
</script>

<template>
  <div>
    <button v-if="!importing" type="button" class="btn-outlined" @click="importing = true">Вставить готовый текст</button>
    <ImportHelper v-else :type="type" @apply="apply" @close="importing = false" />
  </div>
</template>
