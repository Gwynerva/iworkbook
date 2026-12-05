<script setup lang="ts">
// Нижняя лента комнаты занятия: «+» (новый ученик) и карточки учеников двумя группами — «В сети» и «Остальные».
// Порядок карточек общий для тетради; перетаскивание (за аватар или имя) переставляет ученика внутри своей группы,
// остальные места общего порядка не меняются. У края ленты при переносе она сама прокручивается (SortableJS scroll).
import { studentStyle, activityLabel, activityTitle, initials, presenceText } from '#shared/students'
import { moveItem } from '~/composables/useSortable'

export interface RoomStudent { id: string; alias: string; progress: number; lastActiveAt: number | null }
const props = defineProps<{
  students: RoomStudent[]
  /** Цвет каждого ученика (у тех, кто на занятии, — автоматически различимый) */
  colors: Record<string, string | undefined>
  /** Присутствие: 'active' — вкладка активна, 'idle' — неактивна; нет ключа — не в сети */
  presence: Record<string, 'active' | 'idle'>
  /** Список участников уже пришёл с сервера; до этого группы не делятся, чтобы никто не «прыгал» */
  known: boolean
  shown: (id: string) => boolean
  opened: string[]
  now: number
}>()
const emit = defineEmits<{ open: [id: string]; edit: [id: string]; add: []; reorder: [ids: string[]] }>()

const online = computed(() => props.known ? props.students.filter((s) => props.presence[s.id]) : [])
const rest = computed(() => props.known ? props.students.filter((s) => !props.presence[s.id]) : props.students)
const groups = computed(() => [
  { key: 'online', label: 'В сети', items: online.value },
  { key: 'rest', label: props.known ? 'Не в сети' : '', items: rest.value },
].filter((g) => g.items.length))


/** Группа переставлена: её ученики занимают те же места общего порядка в новом порядке */
function reorder(items: RoomStudent[], oldIndex: number, newIndex: number) {
  const moved = moveItem(items.map((s) => s.id), oldIndex, newIndex)
  const inGroup = new Set(moved)
  let i = 0
  emit('reorder', props.students.map((s) => (inGroup.has(s.id) ? moved[i++]! : s.id)))
}

const lists = ref<Record<string, HTMLElement | null>>({})
function sortable(key: string) {
  const el = computed(() => lists.value[key])
  useSortable(el, {
    scrollSensitivity: 64,
    scrollSpeed: 14,
    direction: 'horizontal',
    onSort: ({ oldIndex, newIndex }) => reorder(key === 'online' ? online.value : rest.value, oldIndex, newIndex),
  })
}
sortable('online')
sortable('rest')
</script>

<template>
  <footer class="flex shrink-0 items-stretch border-t border-outline-variant bg-surface-container-low" aria-label="Ученики занятия">
    <div class="flex shrink-0 items-center border-r border-outline-variant px-2">
      <button class="icon-btn-tonal" title="Добавить ученика" aria-label="Добавить ученика" @click="emit('add')"><MaterialIcon name="add" /></button>
    </div>
    <div class="flex min-w-0 flex-1 items-stretch gap-3 overflow-x-auto p-2">
      <p v-if="!students.length" class="self-center px-2 text-body-medium text-on-surface-variant">Учеников пока нет</p>
      <template v-for="(g, gi) in groups" :key="g.key">
        <span v-if="gi" class="w-px shrink-0 self-stretch bg-outline-variant" aria-hidden="true" />
        <section class="flex shrink-0 items-stretch gap-1.5" :aria-label="g.label || 'Ученики'">
          <!-- подпись группы — вертикально слева (снизу вверх), чтобы не занимать высоту ленты -->
          <h2 v-if="g.label" class="shrink-0 rotate-180 self-center text-[10px] leading-none font-semibold tracking-wider whitespace-nowrap text-on-surface-variant/60 uppercase [writing-mode:vertical-rl]">{{ g.label }}</h2>
          <ul :ref="(el) => { lists[g.key] = el as HTMLElement | null }" class="flex gap-2">
            <li
              v-for="s in g.items" :key="s.id"
              class="row student-identity w-44 shrink-0 gap-2 overflow-hidden rounded-md border bg-surface-container-lowest py-1.5 pr-1 pl-2 sm:w-56"
              :style="studentStyle(colors[s.id], s.id)"
              :class="shown(s.id) ? 'student-border shadow-[inset_0_0_0_1px_var(--student-accent)]' : 'border-outline-variant'"
            >
              <span data-grip class="relative z-1 grid size-8 shrink-0 cursor-grab place-items-center rounded-full bg-(--student-accent) text-label-medium font-medium text-surface select-none" aria-hidden="true">
                {{ initials(s.alias) }}
                <span
                  class="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-surface-container-lowest"
                  :class="!known ? 'bg-outline-variant' : presence[s.id] === 'active' ? 'bg-success' : presence[s.id] ? 'bg-warning' : 'bg-outline'"
                />
              </span>
              <button
                class="row-link min-w-0 flex-1 text-left"
                :aria-pressed="opened.includes(s.id)" :aria-current="shown(s.id) ? 'true' : undefined"
                :aria-label="`${s.alias}: ${presenceText(known ? presence[s.id] : null)}, выполнено ${s.progress}%`"
                @click="emit('open', s.id)"
              >
                <span class="flex items-baseline gap-2">
                  <strong data-grip class="relative z-1 min-w-0 cursor-grab truncate text-label-large" :class="presence[s.id] || opened.includes(s.id) ? 'student-name' : 'text-on-surface'">{{ s.alias }}</strong>
                  <span class="ml-auto shrink-0 text-label-medium text-on-surface-variant tabular-nums">{{ s.progress }}%</span>
                </span>
                <span class="mt-0.5 block truncate text-label-small text-on-surface-variant" :title="activityTitle(s.lastActiveAt)">{{ activityLabel(s.lastActiveAt, now) }}</span>
              </button>
              <button class="icon-btn relative z-1 size-8 shrink-0" title="Имя и ссылка ученика" :aria-label="`Изменить данные ученика: ${s.alias}`" @click="emit('edit', s.id)"><MaterialIcon name="edit" /></button>
            </li>
          </ul>
        </section>
      </template>
    </div>
  </footer>
</template>
