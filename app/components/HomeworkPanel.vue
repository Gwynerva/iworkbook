<script setup lang="ts">
import { blockTitle } from '#shared/blocks/registry'
import { isExercise } from '#shared/exercise'
import { count, WORDS } from '#shared/plural'
import { arrangeHomework, dateRelative, dateTitle, groupTitle, type HomeworkDate, type HomeworkGroup } from '#shared/homework'
import type { CopyState, HomeworkItem, ViewBlock } from '#shared/types'
import type { HomeworkForm } from './HomeworkDialog.vue'

/**
 * Вкладка «ДЗ»: даты занятий (ближайшая сверху), внутри — подразделы и свёрнутые строки заданий.
 * Учитель дополнительно видит свои заметки, кнопки правки и ручки для перетаскивания.
 */
/** byId, homework (задания с доступными блоками) и today считает CopyView — та же основа, что у плашек «В ДЗ» в тетради */
const props = defineProps<{ focusClasses: (blockId: string, hwId?: string) => Record<string, boolean>; state: CopyState; teacher: boolean; highlighter: string | null; byId: Map<string, ViewBlock>; homework: HomeworkItem[]; today: string }>()
const emit = defineEmits<{
  act: [body: Record<string, unknown>]
  answer: [blockId: string, key: string, value: unknown]
  highlight: [blockId: string, from: number, to: number, color: string | null]
  reset: [blockId: string]
  done: [hwId: string, done: boolean]
  openBlock: [blockId: string]
}>()

const items = computed(() => props.homework)
const layout = computed(() => arrangeHomework(items.value, props.today))

type Section = HomeworkDate & { kind: 'upcoming' | 'undated' | 'past'; key: string }
const current = computed<Section[]>(() => [
  ...layout.value.upcoming.map((d) => ({ ...d, kind: 'upcoming' as const, key: d.due! })),
  ...(layout.value.undated ? [{ ...layout.value.undated, kind: 'undated' as const, key: 'none' }] : []),
])
const past = computed<Section[]>(() => layout.value.past.map((d) => ({ ...d, kind: 'past' as const, key: d.due! })))
const pastLeft = computed(() => past.value.reduce((n, d) => n + d.total - d.done, 0))
/** Дата скрыта от ученика: её задания ему не приходят вовсе, учитель видит её приглушённой */
function hidden(d: Section) { return !!props.state.homeworkHiddenDates?.includes(d.due ?? '') }

// ---------- что развёрнуто ----------

const dateToggles = reactive(new Map<string, boolean>())
const pastOpen = ref(false)
const openRows = ref(new Set<string>())
/** По умолчанию раскрыта только ближайшая дата */
function dateOpen(d: Section) { return dateToggles.get(d.key) ?? d.key === current.value[0]?.key }
function toggleDate(d: Section) { dateToggles.set(d.key, !dateOpen(d)) }
function toggleRow(id: string) {
  const next = new Set(openRows.value)
  if (!next.delete(id)) next.add(id)
  openRows.value = next
}
/** Раскрыть дату и строку задания: переход по плашке «В ДЗ» и к месту ученика или учителя */
async function reveal(hwId: string, row = true) {
  const h = items.value.find((x) => x.id === hwId)
  if (!h) return
  const key = h.due ?? 'none'
  if (past.value.some((d) => d.key === key)) pastOpen.value = true
  dateToggles.set(key, true)
  if (row && !openRows.value.has(hwId)) openRows.value = new Set(openRows.value).add(hwId)
  await nextTick()
}
const visibleRows = computed(() => [...current.value, ...(pastOpen.value ? past.value : [])]
  .filter(dateOpen).flatMap(date => date.groups.flatMap(group => group.items.filter(expandable).map(item => item.id))))
const canCompact = computed(() => visibleRows.value.length > 0)
const allCompact = computed(() => !visibleRows.value.some(id => openRows.value.has(id)))
function setCompact(compact: boolean) {
  const next = new Set(openRows.value)
  for (const id of visibleRows.value) {
    if (compact) next.delete(id)
    else next.add(id)
  }
  openRows.value = next
}
function markDone(item: HomeworkItem) {
  if (!props.teacher && !item.done) openRows.value.delete(item.id)
  emit('done', item.id, !item.done)
}
function hasErrors(item: HomeworkItem) {
  return props.teacher && Object.values(props.state.states[item.blockId]?.verdicts ?? {}).includes('bad')
}
defineExpose({ reveal, canCompact, allCompact, setCompact })

// ---------- строка задания ----------

function block(h: HomeworkItem) { return props.byId.get(h.blockId) }
function blockOf(h: HomeworkItem): ViewBlock { return block(h)! }
function title(h: HomeworkItem) {
  const b = block(h)
  return b ? blockTitle(b) : h.text || ''
}
/** Текстовый пункт раскрывать незачем: у него нет содержимого, только кнопки учителя */
function expandable(h: HomeworkItem) { return !!h.blockId || props.teacher }
function sectionTitle(d: Section) { return d.due ? dateTitle(d.due) : 'Без даты' }

// ---------- окна учителя ----------

type Dialog =
  | { kind: 'edit'; h: HomeworkItem }
  | { kind: 'again'; h: HomeworkItem }
  | { kind: 'text'; due: string | null }
  | { kind: 'move'; due: string | null; undoneOnly: boolean }
const dialog = ref<Dialog | null>(null)
function submitDialog(form: HomeworkForm) {
  const d = dialog.value
  dialog.value = null
  if (!d) return
  if (d.kind === 'edit') emit('act', { type: 'hwEdit', hwId: d.h.id, due: form.due, group: form.group, ...(d.h.blockId ? { note: form.note } : { text: form.text, links: form.links }) })
  else if (d.kind === 'again') emit('act', { type: 'hwAdd', blockId: d.h.blockId, due: form.due, group: form.group, note: form.note })
  else if (d.kind === 'text') emit('act', { type: 'hwText', text: form.text, links: form.links, due: form.due, group: form.group })
  else emit('act', { type: 'hwMoveDate', from: d.due, to: form.due, undoneOnly: d.undoneOnly })
}

// ---------- перетаскивание за ручку (SortableJS): задания и целые подразделы ----------
// Каждый подраздел — свой список заданий (group 'hw': задание можно перенести в другой подраздел или на другую дату).
// Подразделы переставляются только внутри своей даты. DOM возвращается назад, порядок меняет сервер.
type Place = 'before' | 'after'
const dataDue = (el: HTMLElement) => el.dataset.due || null
function neighbour(item: HTMLElement, selector: string): { id: string; place: Place } | null {
  let prev = item.previousElementSibling as HTMLElement | null
  while (prev && !prev.matches(selector)) prev = prev.previousElementSibling as HTMLElement | null
  if (prev) return { id: prev.dataset.key!, place: 'after' }
  let next = item.nextElementSibling as HTMLElement | null
  while (next && !next.matches(selector)) next = next.nextElementSibling as HTMLElement | null
  return next ? { id: next.dataset.key!, place: 'before' } : null
}
let pendingItem: { hwId: string; targetId: string | null; place: Place; due: string | null; group: string } | null = null
const itemSortable = computed(() => ({
  disabled: !props.teacher,
  group: 'hw',
  draggable: '[data-hw-row]',
  handle: '[data-grip]',
  onEnd(evt: import('sortablejs').SortableEvent) {
    const h = items.value.find((x) => x.id === evt.item.dataset.key)
    const at = neighbour(evt.item, '[data-hw-row]')
    const group = evt.to.dataset.group ?? ''
    // Подраздел, совпадающий с разделом тетради, отдельно не хранится
    pendingItem = h ? { hwId: h.id, targetId: at?.id ?? null, place: at?.place ?? 'after', due: dataDue(evt.to), group: group === h.section ? '' : group } : null
  },
  onSort() { if (pendingItem) emit('act', { type: 'hwMove', ...pendingItem }); pendingItem = null },
}))
let pendingGroup: { due: string | null; group: string; target: string; place: Place } | null = null
const groupSortable = computed(() => ({
  disabled: !props.teacher,
  draggable: '[data-hw-group-block]',
  handle: '[data-group-grip]',
  onEnd(evt: import('sortablejs').SortableEvent) {
    const at = neighbour(evt.item, '[data-hw-group-block]')
    pendingGroup = at ? { due: dataDue(evt.to), group: evt.item.dataset.key!, target: at.id, place: at.place } : null
  },
  onSort() { if (pendingGroup) emit('act', { type: 'hwMoveGroup', ...pendingGroup }); pendingGroup = null },
}))
</script>

<template>
  <div>
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-title-large text-on-surface">Домашнее задание</h2>
      <button v-if="teacher" class="btn-tonal !pr-5 !pl-4" title="Добавить пункт без блока тетради" @click="dialog = { kind: 'text', due: current[0]?.due ?? null }"><MaterialIcon name="add" />Текстовый пункт</button>
    </div>

    <HomeworkNote v-if="teacher" class="mb-4" :value="state.homeworkNote || ''" :maxlength="8000" @save="(text) => emit('act', { type: 'hwNote', text })" />

    <p v-if="!items.length" class="card text-body-medium text-on-surface-variant">
      {{ teacher ? 'Пока пусто. Нажмите «В ДЗ» у упражнения или теории в тетради и выберите дату занятия.' : 'Пока ничего не задано.' }}
    </p>

    <div class="learning-layout homework-dates">
      <template v-for="d in [...current, ...(pastOpen ? past : [])]" :key="d.key">
        <!-- прошедшие даты спрятаны под одной строкой -->
        <button v-if="d.kind === 'past' && d.key === past[0]?.key" class="state-layer flex w-full items-center gap-2 rounded-sm px-2 py-1 text-left text-title-small font-medium text-on-surface-variant" aria-expanded="true" @click="pastOpen = false">
          <MaterialIcon name="expand" class="row-chevron" />Прошедшие
        </button>

        <section :class="{ 'opacity-80': d.kind === 'past' }">
          <header class="flex min-h-14 flex-wrap items-center gap-x-2 gap-y-1 py-2 pr-2 pl-3">
            <button class="state-layer -ml-1 flex min-w-0 flex-1 flex-wrap items-baseline gap-x-2 rounded-sm px-1 py-1.5 text-left" :class="{ 'opacity-60': hidden(d) }" :aria-expanded="dateOpen(d)" @click="toggleDate(d)">
              <MaterialIcon name="expand" class="row-chevron text-primary" :class="{ '-rotate-90': !dateOpen(d) }" />
              <span class="text-title-medium font-medium" :class="d.kind !== 'upcoming' ? 'text-on-surface-variant' : 'text-on-surface'">{{ sectionTitle(d) }}</span>
              <span v-if="d.due" class="text-body-small" :class="d.kind === 'upcoming' ? 'text-primary' : 'text-on-surface-variant'">{{ dateRelative(d.due, today) }}</span>
            </button>
            <span v-if="hidden(d)" class="tag bg-surface-container-highest text-on-surface-variant">Скрыто</span>
            <span class="text-label-medium tabular-nums text-on-surface-variant" title="Сделано заданий">{{ d.done }} из {{ d.total }}</span>
            <template v-if="teacher">
              <button class="block-action" :title="hidden(d) ? 'Показать эту дату ученику' : 'Скрыть эту дату от ученика'" :aria-label="hidden(d) ? 'Показать дату ученику' : 'Скрыть дату от ученика'" @click="emit('act', { type: 'hwDateHidden', due: d.due, hidden: !hidden(d) })"><MaterialIcon :name="hidden(d) ? 'visibility' : 'visibility_off'" /></button>
              <button v-if="d.kind === 'past'" :disabled="d.done === d.total" class="block-action" title="Перенести несделанные задания на новую дату" @click="dialog = { kind: 'move', due: d.due, undoneOnly: true }"><MaterialIcon name="move" /><span class="hidden sm:inline">Несделанное — на дату</span></button>
              <button v-else class="block-action" :title="d.due ? 'Перенести все задания на другую дату' : 'Назначить этим заданиям дату'" :aria-label="d.due ? 'Перенести дату' : 'Назначить дату'" @click="dialog = { kind: 'move', due: d.due, undoneOnly: false }"><MaterialIcon name="move" /></button>
            </template>
          </header>

          <div v-if="dateOpen(d)" class="homework-date-body">
            <HomeworkNote v-if="teacher && d.due" class="mb-1" :value="state.homeworkNotes?.[d.due] || ''" :maxlength="4000" @save="(text) => emit('act', { type: 'hwDateNote', due: d.due, text })" />

            <div v-sortable="groupSortable" :data-due="d.due ?? ''" class="homework-groups">
            <div v-for="g in d.groups" :key="g.title" data-hw-group-block :data-key="g.title">
              <!-- Подраздел без названия получает заголовок только у учителя и только рядом с другими: чтобы его можно было переставить -->
              <h3
                v-if="g.title || (teacher && d.groups.length > 1)"
                data-hw-group
                class="relative flex items-center gap-1 px-1.5 text-title-small font-medium text-primary"
              >
                <DragHandle v-if="teacher && d.groups.length > 1" data-group-grip class="!h-7 !w-5" :label="`Переместить подраздел «${g.title || 'Без подраздела'}»`"><MaterialIcon name="grip" class="!size-4" /></DragHandle>
                <span :class="{ 'px-0.5': !teacher }">{{ g.title || 'Без подраздела' }}</span>
              </h3>

              <div v-sortable="itemSortable" data-hw-list :data-due="d.due ?? ''" :data-group="g.title" class="min-h-3">
              <article
                v-for="h in g.items" :key="h.id"
                data-hw-row :data-key="h.id"
                class="learning-block reading-block relative"
                :class="focusClasses(h.blockId || '', h.id)" :data-view-block="h.blockId || ''" :data-hw-id="h.id" :data-code="block(h)?.code"
              >

                <div class="flex items-center gap-1.5 px-1.5 py-1.5">
                  <DragHandle v-if="teacher" data-grip class="-my-1 -ml-1.5 !h-8" :label="`Переместить задание «${title(h)}»`" />
                  <label class="row-control cursor-pointer" :title="h.done ? 'Снять пометку «Сделано»' : 'Пометить «Сделано»'">
                    <input type="checkbox" :checked="h.done" :aria-label="`Сделано: ${title(h)}`" @change="markDone(h)" />
                  </label>

                  <template v-if="!h.blockId">
                    <button v-if="teacher" type="button" class="row-control" :aria-expanded="openRows.has(h.id)" :aria-label="'Действия: ' + title(h)" @click="toggleRow(h.id)">
                      <MaterialIcon name="expand" class="row-chevron" :class="{ '-rotate-90': !openRows.has(h.id) }" />
                    </button>
                    <HomeworkText :text="h.text || ''" :links="h.links" class="min-w-0 flex-1 whitespace-pre-wrap [overflow-wrap:anywhere]" :class="{ 'text-on-surface-variant': h.done }" />
                  </template>
                  <button v-else type="button" class="state-layer flex min-w-0 flex-1 items-start gap-1.5 rounded-sm text-left" :aria-expanded="openRows.has(h.id)" @click="toggleRow(h.id)">
                    <MaterialIcon name="expand" class="row-chevron text-outline" :class="{ '-rotate-90': !openRows.has(h.id) }" />
                    <span class="min-w-0 flex-1" :class="{ 'text-on-surface-variant': h.done }">
                      <span :class="{ 'block-heading': block(h) }" :data-section-level="block(h)?.level">
                        <BlockNumber v-if="block(h)" :type="blockOf(h).type" :code="blockOf(h).code" class="mr-2" :class="{ '!text-error': hasErrors(h) }" /><span v-if="hasErrors(h)" class="sr-only">Есть ошибки. </span>
                        <span class="[overflow-wrap:anywhere]" :class="{ 'text-body-large': !block(h) }">{{ title(h) }}</span>
                      </span>
                      <span v-if="h.note" class="block text-body-medium text-primary">↳ {{ h.note }}</span>
                    </span>
                  </button>
                </div>

                <div v-if="openRows.has(h.id) && expandable(h)" class="px-3 pb-3">
                  <div v-if="teacher" class="block-toolbar mb-3 flex-wrap border-b border-outline-variant pb-2" aria-label="Действия с заданием">
                    <button class="block-action" title="Изменить дату, подраздел и комментарий" aria-label="Изменить задание" @click="dialog = { kind: 'edit', h }"><MaterialIcon name="edit" /><span class="block-action-label">Изменить</span></button>
                    <button v-if="h.blockId" class="block-action" title="Задать этот же блок ещё раз на другую дату" aria-label="Задать ещё раз" @click="dialog = { kind: 'again', h }"><MaterialIcon name="duplicate" /><span class="block-action-label">Ещё раз</span></button>
                    <span class="flex-1" />
                    <button class="block-action !text-error" title="Убрать из домашнего задания" aria-label="Убрать из домашнего задания" @click="emit('act', { type: 'hwRemove', hwId: h.id })"><MaterialIcon name="delete" /><span class="block-action-label">Убрать</span></button>
                  </div>

                  <template v-if="block(h)">
                    <BlockBody
                      :block="blockOf(h)" :state="state.states[h.blockId]" :teacher="teacher" :highlighter="highlighter"
                      @answer="(k, v) => emit('answer', h.blockId, k, v)"
                      @highlight="(f, t, c) => emit('highlight', h.blockId, f, t, c)"
                    />
                    <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-body-small text-on-surface-variant">
                      <span><template v-if="teacher && h.score?.total">{{ scoreLabel(blockOf(h).type, h.score) }}</template></span>
                      <span class="flex items-center gap-1">
                        <button v-if="isExercise(blockOf(h).type) && state.states[h.blockId]?.started && (teacher || !state.states[h.blockId]?.done)" class="btn-text btn-sm" title="Стереть все ответы и начать упражнение заново" @click="emit('reset', h.blockId)"><MaterialIcon name="restart" class="!size-4" />Заново</button>
                        <button v-if="!blockOf(h).hidden" class="btn-text btn-sm" @click="emit('openBlock', h.blockId)">Открыть в тетради</button>
                      </span>
                    </div>
                  </template>
                </div>
              </article>
              </div>
            </div>
            </div>

            <button v-if="teacher" class="btn-text btn-sm mt-1" @click="dialog = { kind: 'text', due: d.due }"><MaterialIcon name="add" class="!size-4" />Текстовый пункт</button>
          </div>
        </section>
      </template>

      <button v-if="past.length && !pastOpen" class="state-layer flex min-h-14 w-full flex-wrap items-center gap-2 rounded-md px-3 py-2 text-left text-body-medium text-on-surface-variant" aria-expanded="false" @click="pastOpen = true">
        <MaterialIcon name="expand" class="row-chevron -rotate-90" />
        <span class="text-title-medium font-medium">Прошедшие</span>
        <span class="text-body-small">{{ count(past.length, WORDS.date) }}</span>
        <span class="ml-auto text-label-medium tabular-nums">{{ pastLeft ? `не сделано: ${pastLeft}` : 'всё сделано' }}</span>
      </button>
    </div>

    <template v-if="dialog">
      <HomeworkDialog
        v-if="dialog.kind === 'edit'"
        heading="Изменить задание" :subject="title(dialog.h)"
        :fields="dialog.h.blockId ? ['due', 'group', 'note'] : ['text', 'due', 'group']"
        :initial="{ due: dialog.h.due, group: dialog.h.group, note: dialog.h.note, text: dialog.h.text, links: dialog.h.links }"
        :items="items" :copy-id="state.copy.id" :group-default="dialog.h.section" :require-due="false"
        @submit="submitDialog" @close="dialog = null"
      />
      <HomeworkDialog
        v-else-if="dialog.kind === 'again'"
        heading="Задать ещё раз" :subject="title(dialog.h)" submit-label="Добавить"
        :fields="['due', 'group', 'note']" :initial="{ group: dialog.h.group }"
        :items="items" :copy-id="state.copy.id" :group-default="dialog.h.section" remember
        @submit="submitDialog" @close="dialog = null"
      />
      <HomeworkDialog
        v-else-if="dialog.kind === 'text'"
        heading="Текстовый пункт" subject="Задание без блока тетради" submit-label="Добавить"
        :fields="['text', 'due', 'group']" :initial="dialog.due ? { due: dialog.due } : {}"
        :items="items" :copy-id="state.copy.id"
        @submit="submitDialog" @close="dialog = null"
      />
      <HomeworkDialog
        v-else
        :heading="dialog.undoneOnly ? 'Перенести несделанное' : dialog.due ? 'Перенести дату' : 'Назначить дату'"
        :subject="dialog.due ? dateTitle(dialog.due) : 'Задания без даты'" submit-label="Перенести"
        :fields="['due']" :initial="{ due: null }"
        :items="items" :copy-id="state.copy.id"
        @submit="submitDialog" @close="dialog = null"
      />
    </template>
  </div>
</template>
