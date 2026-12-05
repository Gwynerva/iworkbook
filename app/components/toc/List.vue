<script setup lang="ts">
// Список оглавления — один и тот же в боковой колонке и в выдвижной панели (см. TocLayout).
// Если передан поисковый индекс, сверху поле фильтра: пока в нём есть текст, вместо разделов
// показываются найденные блоки (номер, название, тип и фрагмент с совпадением).
import { searchBlocks, type SearchDoc, type SearchResult } from '#shared/search'

export interface TocItem {
  id: string
  /** Номер раздела, например «1.2» — выводится перед названием */
  code?: string
  title: string
  /** Короткая пометка справа, например «3/5» — сколько упражнений готово */
  note?: string
  muted?: boolean
  /** Уровень вложенности, с 1 */
  level?: number
}

const props = defineProps<{ items: TocItem[]; active?: string; search?: SearchDoc[] }>()
const emit = defineEmits<{ go: [id: string]; open: [id: string] }>()
const query = defineModel<string>('query', { default: '' })
const resultsId = useId()

// Поиск с небольшой задержкой: индекс большой тетради — сотни блоков текста
const applied = ref(query.value)
let timer: ReturnType<typeof setTimeout> | undefined
watch(query, (value) => {
  clearTimeout(timer)
  if (!value.trim()) applied.value = ''
  else timer = setTimeout(() => (applied.value = value), 120)
})
onBeforeUnmount(() => clearTimeout(timer))
const searching = computed(() => !!query.value.trim())
const results = computed<SearchResult[]>(() => (props.search && applied.value.trim() ? searchBlocks(props.search, applied.value) : []))

const input = ref<HTMLInputElement>(), list = ref<HTMLElement>()
function buttons() { return [...(list.value?.querySelectorAll<HTMLElement>('[data-result]') ?? [])] }
function inputKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') { e.preventDefault(); buttons()[0]?.focus() }
  else if (e.key === 'Enter') { e.preventDefault(); const first = results.value[0]; if (first) emit('open', first.id) }
  else if (e.key === 'Escape' && query.value) { e.preventDefault(); e.stopPropagation(); query.value = '' }
}
function listKey(e: KeyboardEvent) {
  if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
  e.preventDefault()
  const all = buttons(), i = all.indexOf(document.activeElement as HTMLElement)
  if (e.key === 'ArrowUp' && i <= 0) input.value?.focus()
  else all[Math.min(all.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))]?.focus()
}
function clear() { query.value = ''; input.value?.focus() }

// Длинное оглавление: текущий раздел всегда виден в списке, пока читают тетрадь
const nav = ref<HTMLElement>()
watch(() => props.active, async () => {
  await nextTick()
  nav.value?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
})
</script>

<template>
  <div class="flex min-h-0 flex-1 flex-col text-body-medium">
    <!-- Заголовка нет: сверху сразу поиск, рядом — кнопка закрытия выдвижной панели (слот actions). Название — для экранных дикторов. -->
    <span class="sr-only"><slot name="title">Оглавление</slot></span>
    <div v-if="search || $slots.actions" class="flex shrink-0 items-center gap-1 pb-2">
      <div v-if="search" class="relative min-w-0 flex-1">
        <MaterialIcon name="search" class="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-on-surface-variant" />
        <input
          ref="input" v-model="query" type="search" enterkeyhint="search" autocomplete="off" spellcheck="false"
          class="input-sm toc-search !pr-10 !pl-10" placeholder="Поиск по оглавлению"
          aria-label="Поиск по оглавлению" :aria-controls="searching ? resultsId : undefined"
          @keydown="inputKey"
        />
        <button v-if="query" type="button" class="icon-btn absolute top-1/2 right-1 !size-8 -translate-y-1/2" title="Очистить" aria-label="Очистить поиск" @click="clear"><MaterialIcon name="close" class="!size-4.5" /></button>
      </div>
      <span v-else class="flex-1" />
      <slot name="actions" />
    </div>

    <Transition name="toc-swap" mode="out-in">
      <div v-if="searching" key="results" ref="list" class="scrollbar-start -ml-2 min-h-0 flex-1 overflow-y-auto overscroll-contain" @keydown="listKey">
        <p class="flex items-center gap-2 px-3 pb-1 text-label-medium text-on-surface-variant" role="status"><UiSpinner v-if="applied.trim() !== query.trim()" size="sm" label="Ищем" />{{ applied.trim() !== query.trim() ? '' : results.length ? `Найдено: ${results.length}${results.length === 30 ? '+' : ''}` : 'Ничего не найдено' }}</p>
        <p v-if="!results.length && applied.trim() === query.trim()" class="px-3 text-body-small text-on-surface-variant">Попробуйте номер, например У.2.1, или одно слово из задания.</p>
        <ul :id="resultsId" aria-label="Результаты поиска">
          <li v-for="r in results" :key="r.id">
            <button type="button" data-result class="state-layer flex w-full flex-col gap-0.5 rounded-md px-3 py-2 text-left" @click="emit('open', r.id)">
              <span class="flex w-full min-w-0 items-baseline gap-2">
                <span v-if="r.code" class="shrink-0 font-medium text-primary tabular-nums">{{ r.code }}</span>
                <span class="min-w-0 flex-1 truncate text-on-surface" :title="r.title || r.typeLabel">{{ r.title || r.typeLabel }}</span>
              </span>
              <span v-if="r.title" class="truncate text-label-small italic text-on-surface-variant/65">{{ r.typeLabel }}</span>
              <span v-if="r.snippet" class="line-clamp-2 text-body-small text-on-surface-variant [overflow-wrap:anywhere]"><template v-for="(p, i) in r.snippet" :key="i"><mark v-if="p.hit" class="rounded-xs bg-secondary-container px-px font-medium text-on-secondary-container">{{ p.text }}</mark><template v-else>{{ p.text }}</template></template></span>
            </button>
          </li>
        </ul>
      </div>
      <nav v-else ref="nav" key="toc" class="scrollbar-start -ml-2 min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="Оглавление">
        <button
          v-for="it in items" :key="it.id" type="button"
          class="nav-item" :aria-current="active === it.id ? 'true' : undefined"
          :class="[active === it.id ? 'bg-secondary-container text-on-secondary-container' : it.muted ? 'text-on-surface-variant' : 'text-on-surface']"
          :style="{ paddingLeft: `${0.75 + ((it.level || 1) - 1) * 0.75}rem` }"
          @click="emit('go', it.id)"
        >
          <span v-if="it.code" class="shrink-0 font-medium text-primary tabular-nums">{{ it.code }}</span>
          <span class="min-w-0 flex-1 [overflow-wrap:anywhere]">{{ it.title }}</span>
          <span v-if="it.note" class="shrink-0 text-label-medium tabular-nums" :class="active === it.id ? '' : 'text-on-surface-variant'">{{ it.note }}</span>
        </button>
      </nav>
    </Transition>
  </div>
</template>
