<script setup lang="ts">
import { JOIN_LABELS, type JoinMode } from '#shared/exercise'

// Быстрая вставка готового текста: «уд__рать» → нужно вписать букву, «(пол)яблока» → выбрать написание.
// На выходе — разметка упражнения: уд/а/рать, /пол-яблока/.
const props = defineProps<{ type: 'gaps' | 'brackets' }>()
const emit = defineEmits<{ apply: [text: string]; close: [] }>()

const source = ref('')
const answers = ref<Record<number, string>>({})

const PATTERNS = {
  gaps: /_+|…/g,
  brackets: /\(([^()\s]+)\)\s?([\p{L}\p{N}-]+)/gu,
}

type Part = { text: string } | { item: number; match: RegExpMatchArray }

const parts = computed<Part[]>(() => {
  const result: Part[] = []
  let last = 0
  let n = 0
  for (const m of source.value.matchAll(PATTERNS[props.type])) {
    result.push({ text: source.value.slice(last, m.index) })
    result.push({ item: n++, match: m })
    last = m.index! + m[0].length
  }
  result.push({ text: source.value.slice(last) })
  return result
})

const total = computed(() => parts.value.filter((p) => 'item' in p).length)
const filled = computed(() => parts.value.filter((p) => 'item' in p && answers.value[p.item]?.trim()).length)

watch(source, () => (answers.value = {}))

const SIGN: Record<JoinMode, string> = { join: '+', hyphen: '-', space: ' ' }

function result() {
  // Слеш — управляющий символ разметки: в обычном тексте он экранируется
  const plain = (s: string) => s.replaceAll('/', '\\/')
  return parts.value
    .map((p) => {
      if ('text' in p) return plain(p.text)
      const a = answers.value[p.item]?.trim()
      if (props.type === 'gaps') return a ? `/${plain(a)}/` : p.match[0]
      return a ? `/${plain(p.match[1]!)}${SIGN[a as JoinMode]}${plain(p.match[2]!)}/` : plain(p.match[0])
    })
    .join('')
}

function apply() {
  emit('apply', result())
  source.value = ''
}
</script>

<template>
  <div class="space-y-3 rounded-md border border-outline-variant bg-surface-container-low p-4">
    <div class="flex items-center justify-between">
      <span class="text-title-small font-medium">Вставка готового текста</span>
      <button type="button" class="icon-btn -my-2 -mr-2" title="Закрыть" @click="emit('close')" aria-label="Закрыть"><MaterialIcon name="close" /></button>
    </div>
    <p class="text-body-medium text-on-surface-variant">
      {{
        type === 'gaps'
          ? 'Вставьте текст с пропусками «__», затем впишите правильные буквы.'
          : 'Вставьте текст со скобками вида «(пол)яблока», затем выберите правильное написание.'
      }}
    </p>
    <textarea v-model="source" rows="4" class="input-area !text-body-medium" placeholder="Вставьте текст сюда" />

    <template v-if="total">
      <div class="rounded-sm border border-outline-variant bg-surface-container-lowest p-3 text-lg leading-[2.4] whitespace-pre-wrap">
        <template v-for="(p, i) in parts" :key="i">
          <template v-if="'text' in p">{{ p.text }}</template>
          <input
            v-else-if="type === 'gaps'"
            v-model="answers[p.item]"
            class="mx-px w-[2.4ch] rounded-sm border-b-2 border-primary bg-secondary-container text-center text-on-secondary-container outline-none focus:bg-primary/12"
          />
          <span v-else class="inline-flex items-center gap-1 rounded-xs bg-surface-container px-1 leading-normal">
            ({{ p.match[1] }}){{ p.match[2] }}
            <button
              v-for="(label, mode) in JOIN_LABELS"
              :key="mode"
              type="button"
              class="state-layer rounded-xs border px-1.5 py-0.5 text-label-medium"
              :aria-pressed="answers[p.item] === mode"
              :class="answers[p.item] === mode ? 'border-transparent bg-secondary-container text-on-secondary-container' : 'border-outline-variant text-on-surface-variant'"
              @click="answers[p.item] = mode"
            >
              {{ label }}
            </button>
          </span>
        </template>
      </div>
      <div class="flex items-center justify-between gap-2 text-body-medium">
        <span :class="filled < total ? 'text-warning' : 'text-on-surface-variant'">
          Заполнено {{ filled }} из {{ total }}<template v-if="filled < total">, незаполненные останутся как в тексте</template>
        </span>
        <button type="button" class="btn-filled shrink-0" @click="apply">Добавить в упражнение</button>
      </div>
    </template>
    <p v-else-if="source.trim()" class="text-body-medium text-warning">
      {{ type === 'gaps' ? 'В тексте не найдено пропусков «__».' : 'В тексте не найдено скобок вида «(пол)яблока».' }}
    </p>
  </div>
</template>
