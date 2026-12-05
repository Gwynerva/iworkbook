<script setup lang="ts">
// Оглавление + содержимое. Единственная точка входа подсистемы TOC:
//   • хватает места (ширина самого контейнера, не окна) — оглавление пристыковано слева на всю высоту;
//   • не хватает — круглая кнопка (FAB) в правом нижнем углу, по нажатию то же оглавление выезжает слева поверх.
// В обоих случаях это одна и та же панель (фон, скругление справа, отступы) — меняется только, лежит ли она поверх.
// Горизонтальные поля содержимого задаёт сам TocLayout, чтобы панель доходила до края.
// По умолчанию кнопка и панель привязаны к окну. Если предок дал provide('tocHost', элемент) — к этому элементу
// (панель ученика в комнате занятия): так кнопки соседних панелей не накладываются.
// Передан search (индекс из shared/search.ts) — в оглавлении есть поиск; найденный блок приходит событием open.
// Масштаб тетради (zoom) задаётся на содержимом слота; само оглавление не масштабируется.
import { DialogClose, DialogContent, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { TOC_WIDTH, tocMode } from '#shared/sections'
import type { SearchDoc } from '#shared/search'
import type { TocItem } from './List.vue'

const props = withDefaults(defineProps<{
  items: TocItem[]
  active?: string
  /** Поисковый индекс блоков; не передан — поля поиска нет */
  search?: SearchDoc[]
  /** Сколько ширины, px, должно остаться содержимому, чтобы оглавление встало сбоку */
  minContent?: number
}>(), { minContent: 640 })
const emit = defineEmits<{ go: [id: string]; open: [id: string] }>()

const host = inject<Ref<HTMLElement | undefined> | undefined>('tocHost', undefined)
const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const title = ref<HTMLElement>()
const open = ref(false)
/** Текст поиска общий для колонки и выдвижной панели: при смене режима он не теряется */
const query = ref('')
const enabled = computed(() => props.items.length > 0 || !!props.search?.length)
const mode = ref<'side' | 'fab'>('fab')
/** Пристыкованная панель: начинается сразу под липкой шапкой и занимает всю оставшуюся высоту */
const sticky = ref({ top: 0, height: 480 })

function measure() {
  const el = root.value
  if (!el) return
  mode.value = tocMode(el.clientWidth, props.minContent)
  const scroller = el.closest<HTMLElement>('[data-scroll-surface]')
  const header = scroller?.querySelector<HTMLElement>('[data-presence-occlusion]')?.offsetHeight ?? 0
  sticky.value = { top: header, height: Math.max(160, (scroller?.clientHeight ?? innerHeight) - header) }
  if (mode.value === 'side') open.value = false
}
let observer: ResizeObserver | undefined
onMounted(() => {
  observer = new ResizeObserver(measure)
  observer.observe(root.value!)
  const scroller = root.value!.closest('[data-scroll-surface]')
  if (scroller) observer.observe(scroller)
  measure()
})
onBeforeUnmount(() => observer?.disconnect())
watch(() => props.minContent, measure)

function pick(id: string) {
  open.value = false
  emit('go', id)
}
/** Найденный блок: панель закрываем, текст поиска оставляем — можно пройтись по остальным результатам */
function found(id: string) {
  open.value = false
  emit('open', id)
}
/** Esc в выдвижной панели сначала очищает поиск, и только потом закрывает её */
function escape(e: KeyboardEvent) {
  if (!query.value) return
  e.preventDefault()
  query.value = ''
}
</script>

<template>
  <div ref="root" class="min-w-0" :class="enabled && mode === 'side' ? 'grid items-start' : ''" :style="enabled && mode === 'side' ? { gridTemplateColumns: `${TOC_WIDTH}px minmax(0, 1fr)` } : undefined">
    <aside
      v-if="enabled && mode === 'side'"
      class="toc-panel toc-docked sticky"
      :style="{ top: `${sticky.top}px`, height: `${sticky.height}px` }"
      aria-label="Оглавление"
    >
      <TocList v-model:query="query" :items="items" :active="active" :search="search" @go="pick" @open="found" />
    </aside>

    <div class="min-w-0" :class="[host ? 'px-3' : 'px-3 sm:px-6', { 'pb-20': enabled && mode === 'fab' }]"><slot /></div>

    <template v-if="enabled && mode === 'fab'">
      <Teleport :to="host" :disabled="!host">
        <button
          ref="trigger" v-show="!open" type="button"
          class="state-layer bottom-4 left-4 inline-flex size-14 items-center justify-center rounded-full bg-primary-container text-on-primary-container shadow-elev-3"
          :class="host ? 'absolute z-30' : 'fixed z-sticky'"
          title="Оглавление и поиск" aria-label="Оглавление и поиск" aria-haspopup="dialog" @click="open = true"
        ><MaterialIcon name="toc" class="!size-6" /></button>
      </Teleport>
      <DialogRoot v-model:open="open">
        <DialogPortal :to="host || 'body'">
          <DialogOverlay class="ui-fade inset-0 bg-scrim/40" :class="host ? 'absolute z-30' : 'fixed z-dialog'" />
          <DialogContent
            class="toc-panel ui-slide-start inset-y-0 left-0 w-[min(20rem,88%)] shadow-elev-3 outline-none"
            :class="host ? 'absolute z-30' : 'fixed z-dialog'" :aria-describedby="undefined"
            @open-auto-focus.prevent="title?.focus({ preventScroll: true })"
            @close-auto-focus.prevent="trigger?.focus({ preventScroll: true })"
            @escape-key-down="escape"
          >
            <TocList v-model:query="query" :items="items" :active="active" :search="search" @go="pick" @open="found">
              <template #title><DialogTitle as-child><span ref="title" tabindex="-1">Оглавление</span></DialogTitle></template>
              <template #actions><DialogClose class="icon-btn" title="Закрыть" aria-label="Закрыть оглавление"><MaterialIcon name="close" /></DialogClose></template>
            </TocList>
          </DialogContent>
        </DialogPortal>
      </DialogRoot>
    </template>
  </div>
</template>
