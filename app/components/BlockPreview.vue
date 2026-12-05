<script setup lang="ts">
// Предпросмотр блока в редакторе: блок выглядит и работает так же, как в тетради ученика.
// Ответы живут только здесь и никуда не сохраняются — можно попробовать упражнение самому.
import { canonical, normalizeBlock } from '#shared/blocks/canonical'
import type { Block, BlockState } from '#shared/types'

const props = defineProps<{ block: Block; code?: string }>()

const view = computed(() => previewBlock(props.block, props.code))
const empty = (): BlockState => ({ answers: {}, verdicts: {}, expected: {}, done: false, started: false, highlights: [] })
const state = ref<BlockState>(empty())
// Правка содержимого меняет набор полей: начатые ответы к новому тексту не относятся
watch(() => canonical(normalizeBlock(props.block).content), () => { state.value = empty() })

function answer(key: string, value: unknown) {
  if (value === null || value === undefined) delete state.value.answers[key]
  else state.value.answers[key] = value
}
const answered = computed(() => Object.keys(state.value.answers).length > 0)
</script>

<template>
  <div class="reading-block rounded-md border border-dashed border-outline-variant bg-surface p-4">
    <div class="mb-3 flex items-center justify-between gap-2 text-label-medium text-on-surface-variant">
      <span class="inline-flex items-center gap-1"><MaterialIcon name="visibility" class="!size-4" />Так блок видит ученик</span>
      <button v-if="answered" type="button" class="btn-text btn-sm" @click="state = empty()"><MaterialIcon name="restart" class="!size-4" />Заново</button>
    </div>
    <BlockBody :block="view" :state="state" @answer="answer" />
  </div>
</template>
