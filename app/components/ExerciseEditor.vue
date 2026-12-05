<script setup lang="ts">
// Редактор упражнения любого вида: общие поля (образец, правило, текст разметки, предпросмотр),
// а всё, что зависит от вида, берётся из его клиентского модуля (app/exercises).
import { parseExercise, type ExerciseType } from '#shared/exercise'
import type { ExerciseContent } from '#shared/types'
import { exerciseUi } from '~/exercises/registry'

const props = defineProps<{ type: ExerciseType }>()
const content = defineModel<ExerciseContent>({ required: true })
const patch = usePatch(content)

const ui = computed(() => exerciseUi(props.type))
const parsed = computed(() => parseExercise(props.type, content.value))

/** Предпросмотр вида pick: учитель щёлкает по слову и выбирает правильный вариант */
function setRole(key: string, role: unknown) {
  const roles = { ...(content.value.roles ?? {}) }
  if (role) roles[key] = role as string
  else delete roles[key]
  patch({ roles })
}
</script>

<template>
  <div class="space-y-3">
    <p class="text-body-medium whitespace-pre-line text-on-surface-variant">{{ ui.help }}</p>
    <input :value="content.sample || ''" class="input" placeholder="Образец выполнения (необязательно)" @input="patch({ sample: ($event.target as HTMLInputElement).value })" />
    <textarea :value="content.instruction || ''" class="input-area" rows="2" placeholder="Алгоритм или краткое правило перед заданием" @input="patch({ instruction: ($event.target as HTMLTextAreaElement).value })" />

    <component :is="ui.options" v-if="ui.options && !ui.optionsBelow" v-model="content" :type="type" v-bind="ui.optionsProps" />
    <textarea
      v-if="!ui.noText"
      :value="content.text"
      rows="5"
      class="input-area font-mono !text-body-medium"
      :placeholder="ui.textPlaceholder ?? 'Текст упражнения'"
      @input="patch({ text: ($event.target as HTMLTextAreaElement).value })"
    />
    <component :is="ui.options" v-if="ui.options && ui.optionsBelow" v-model="content" :type="type" v-bind="ui.optionsProps" />

    <p v-if="ui.preview === 'pick' && Object.keys(content.roles ?? {}).length" class="text-body-small text-on-surface-variant">
      Если добавить или убрать слова в начале текста, отметки сдвинутся — проверьте их в предпросмотре.
    </p>
    <ul v-if="parsed.errors.length" class="text-body-medium text-error">
      <li v-for="(e, i) in parsed.errors" :key="i">{{ e }}</li>
    </ul>

    <div v-if="(content.text?.trim() || parsed.doc.keys.length) && ui.preview !== 'none'" class="rounded-md bg-surface-container-low p-4">
      <div class="mb-2 flex justify-between text-label-medium text-on-surface-variant">
        <span>{{ ui.preview === 'pick' ? 'Щёлкайте по словам, чтобы задать ответ' : 'Предпросмотр с ответами' }}</span>
        <span>{{ ui.summary(parsed) }}</span>
      </div>
      <ExerciseView v-if="ui.preview === 'pick'" :type="type" :doc="parsed.doc" :answers="content.roles ?? {}" interactive @answer="setRole" />
      <ExerciseView v-else :type="type" :doc="parsed.doc" :show-key="parsed.key" />
    </div>
  </div>
</template>
