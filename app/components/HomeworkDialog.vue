<script setup lang="ts">
import { dateRelative, dateShort, dateTitle, groupTitle, localDate } from '#shared/homework'
import type { HomeworkItem, HomeworkLink } from '#shared/types'

export interface HomeworkForm { due: string | null; group: string; note: string; text: string; links: HomeworkLink[] }
type Field = 'text' | 'due' | 'group' | 'note'

/** Окно учителя: к какому занятию задать, в какой подраздел положить и что написать ученику. */
const props = withDefaults(defineProps<{
  heading: string
  /** О чём окно: название блока или даты */
  subject?: string
  fields: Field[]
  initial?: Partial<HomeworkForm>
  /** Все задания ученика: из них берутся уже существующие даты и подразделы */
  items: HomeworkItem[]
  /** Ключ ученика: последняя выбранная дата запоминается в этом браузере */
  copyId: string
  /** Раздел тетради — подраздел, в который задание попадёт, если поле оставить пустым */
  groupDefault?: string
  submitLabel?: string
  /** Новое задание нельзя добавить без даты; у старого задания без даты её можно не трогать */
  requireDue?: boolean
  /** Запоминать выбранную дату как «последнюю» */
  remember?: boolean
}>(), { submitLabel: 'Сохранить', requireDue: true, remember: false })
const emit = defineEmits<{ submit: [form: HomeworkForm]; close: [] }>()

const today = localDate()
const storageKey = `hw:lastDue:${props.copyId}`
function lastDue() {
  try { const v = localStorage.getItem(storageKey); return v && v >= today ? v : null } catch { return null }
}
/** Быстрый выбор: предстоящие даты, на которые уже что-то задано, и последняя выбранная */
const quick = computed(() => [...new Set([...props.items.map((h) => h.due), lastDue()].filter((d): d is string => !!d && d >= today))].sort().slice(0, 5))

const form = reactive<HomeworkForm>({
  due: props.initial?.due !== undefined ? props.initial.due : lastDue() ?? quick.value[0] ?? null,
  group: props.initial?.group ?? '',
  note: props.initial?.note ?? '',
  text: props.initial?.text ?? '',
  links: props.initial?.links ?? [],
})
const has = (f: Field) => props.fields.includes(f)
/** Подразделы, которые уже есть в выбранной дате */
const groups = computed(() => [...new Set(props.items.filter((h) => h.due === form.due).map(groupTitle).filter(Boolean))])
const pastDue = computed(() => !!form.due && form.due < today)
const error = computed(() => {
  if (has('text') && !form.text.trim()) return 'Напишите, что нужно сделать'
  if (has('text') && form.text.trim().length > 500) return 'Сократите текст до 500 символов'
  if (has('due') && props.requireDue && !form.due) return 'Выберите дату занятия'
  if (has('due') && pastDue.value && form.due !== (props.initial?.due ?? null)) return 'Эта дата уже прошла'
  return ''
})
const tried = ref(false)
function submit() {
  tried.value = true
  if (error.value) return
  if (props.remember && form.due) try { localStorage.setItem(storageKey, form.due) } catch {}
  emit('submit', { due: form.due || null, group: form.group.trim(), note: form.note.trim(), text: form.text, links: form.links })
}

const first = ref<HTMLElement>()
onMounted(() => nextTick(() => first.value?.focus()))
const uid = useId()
</script>

<template>
  <UiDialog :title="heading" :subtitle="subject" @close="emit('close')">
    <form :id="`${uid}-form`" class="space-y-4" @submit.prevent="submit">
      <HomeworkTextEditor v-if="has('text')" :text="form.text" :links="form.links" @change="(text,links) => { form.text = text; form.links = links }" />

      <fieldset v-if="has('due')" class="space-y-2">
        <legend class="field-label">К какому занятию</legend>
        <div v-if="quick.length" class="flex flex-wrap gap-2">
          <button
            v-for="d in quick" :key="d" type="button"
            :class="form.due === d ? 'chip-selected' : 'chip'"
            :aria-pressed="form.due === d" :title="dateTitle(d)"
            @click="form.due = d"
          >{{ dateShort(d) }}</button>
        </div>
        <input :ref="(el) => { if (!has('text')) first = el as HTMLElement }" v-model="form.due" type="date" :min="today" class="input" aria-label="Дата занятия" />
        <p v-if="form.due" class="px-4 text-body-small text-on-surface-variant">{{ dateTitle(form.due) }} · {{ dateRelative(form.due, today) }}</p>
      </fieldset>

      <label v-if="has('group')" class="block">
        <span class="field-label">Подраздел</span>
        <input v-model="form.group" :list="`${uid}-groups`" maxlength="80" class="input" :placeholder="groupDefault ? `Как в тетради: ${groupDefault}` : 'Например: Карточки'" />
        <datalist :id="`${uid}-groups`"><option v-for="g in groups" :key="g" :value="g" /></datalist>
      </label>

      <label v-if="has('note')" class="block">
        <span class="field-label">Комментарий ученику</span>
        <input v-model="form.note" maxlength="500" class="input" placeholder="Необязательно" />
      </label>

      <p v-if="tried && error" role="alert" class="text-body-medium text-error">{{ error }}</p>
    </form>
    <template #actions>
      <button type="button" class="btn-text" @click="emit('close')">Отмена</button>
      <button type="submit" :form="`${uid}-form`" class="btn-filled">{{ submitLabel }}</button>
    </template>
  </UiDialog>
</template>
