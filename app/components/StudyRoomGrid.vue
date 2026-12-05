<script setup lang="ts">
// Комната занятия: панели учеников в свободной раскладке (дерево делений, shared/layout.ts).
// Раскладку строят переносом панели за ручку: под курсором показывается ровно та область, которую панель
// займёт после отпускания, с подписью (сбоку от другой панели, обмен местами, край комнаты).
// Панели рисуются плоским списком с абсолютными координатами — при перестройке они не пересоздаются,
// поэтому не рвётся соединение и не сбрасывается прокрутка внутри тетради.
import { studentStyle } from '#shared/students'
import { cornerDrop, dropPanel, panelIds, panelRects, resizeSplit, type Corner, type LayoutNode, type Rect, type Separator, type Zone } from '#shared/layout'

const props = defineProps<{ active: string; expanded?: string; narrow: boolean; names: Record<string, string>; colors?: Record<string, string | undefined>; aspect?: number }>()
const tree = defineModel<LayoutNode | null>('tree', { required: true })

const box = ref<HTMLElement>()
const rects = computed(() => panelRects(tree.value))

// Порядок в DOM постоянный (по времени открытия): перестановка в раскладке не двигает узлы
const order = ref<string[]>([])
watch(() => panelIds(tree.value), (ids) => { order.value = [...order.value.filter((id) => ids.includes(id)), ...ids.filter((id) => !order.value.includes(id))] }, { immediate: true })

const single = computed(() => props.narrow || !!props.expanded)
function visible(id: string) { return props.expanded ? id === props.expanded : !props.narrow || id === props.active }
const FULL: Rect = { x: 0, y: 0, w: 1, h: 1 }
function place(r: Rect | undefined, inset = 4) {
  const v = r ?? FULL
  return { left: `calc(${v.x * 100}% + ${inset}px)`, top: `calc(${v.y * 100}% + ${inset}px)`, width: `calc(${v.w * 100}% - ${inset * 2}px)`, height: `calc(${v.h * 100}% - ${inset * 2}px)` }
}
function panelStyle(id: string) { return place(single.value ? FULL : rects.value.panels[id]) }

// ---------- объявления для экранного диктора ----------
const announcement = ref('')
const name = (id: string) => props.names[id] || 'Ученик'
const SIDE_LABEL: Record<Exclude<Zone, 'center'>, string> = { left: 'Слева', right: 'Справа', top: 'Сверху', bottom: 'Снизу' }
const ROOT_LABEL: Record<Exclude<Zone, 'center'>, string> = { left: 'На всю высоту слева', right: 'На всю высоту справа', top: 'На всю ширину сверху', bottom: 'На всю ширину снизу' }
function label(target: string, zone: Zone) {
  if (target === 'root') return zone === 'center' ? '' : ROOT_LABEL[zone]
  return zone === 'center' ? `Поменять местами · ${name(target)}` : `${SIDE_LABEL[zone]} · ${name(target)}`
}

const CORNER_LABEL: Record<Corner, string> = { 'top-left': 'В угол сверху слева', 'top-right': 'В угол сверху справа', 'bottom-left': 'В угол снизу слева', 'bottom-right': 'В угол снизу справа' }
/** Куда можно бросить панель: к другой панели, к краю комнаты или в угол комнаты (сетка) */
type Drop = { target: string; zone: Zone } | { corner: Corner }
function result(source: string, d: Drop) {
  return 'corner' in d ? cornerDrop(tree.value, source, d.corner, props.aspect) : dropPanel(tree.value, source, d.target, d.zone)
}
function describe(d: Drop) { return 'corner' in d ? `${CORNER_LABEL[d.corner]} · сетка` : label(d.target, d.zone) }

/** Тот же перенос, что и мышью, — для меню панели и клавиатуры */
function applyDrop(source: string, d: Drop) {
  const next = result(source, d)
  if (next === tree.value) return
  tree.value = next
  announcement.value = `Панель ${name(source)}: ${describe(d)}`
}
function apply(source: string, target: string, zone: Zone) { applyDrop(source, { target, zone }) }

// ---------- перенос панели ----------
const EDGE = 28, CORNER = 72
interface Drag { id: string; x: number; y: number; started: boolean; drop?: Drop }
const drag = ref<Drag | null>(null)
let origin = { x: 0, y: 0 }
/** Завершить текущий перенос (без применения): при размонтировании, пока панель ещё тащат */
let stopDrag: (() => void) | undefined
onBeforeUnmount(() => stopDrag?.())

function hit(clientX: number, clientY: number): Drop | null {
  const el = box.value, d = drag.value
  if (!el || !d) return null
  const r = el.getBoundingClientRect()
  const px = clientX - r.left, py = clientY - r.top
  if (px < 0 || py < 0 || px > r.width || py > r.height) return null
  // угол комнаты — ровная сетка с панелью в этом углу (от четырёх панелей)
  if (panelIds(tree.value).length >= 4) {
    const nearX = px < CORNER ? 'left' : r.width - px < CORNER ? 'right' : '', nearY = py < CORNER ? 'top' : r.height - py < CORNER ? 'bottom' : ''
    if (nearX && nearY) return { corner: `${nearY}-${nearX}` as Corner }
  }
  // край всей комнаты
  const edges = [['left', px], ['right', r.width - px], ['top', py], ['bottom', r.height - py]] as const
  const nearest = [...edges].sort((a, b) => a[1] - b[1])[0]!
  if (nearest[1] < EDGE && panelIds(tree.value).length > 1) return { target: 'root', zone: nearest[0] }
  const fx = px / r.width, fy = py / r.height
  const found = Object.entries(rects.value.panels).find(([, p]) => fx >= p.x && fx <= p.x + p.w && fy >= p.y && fy <= p.y + p.h)
  if (!found || found[0] === d.id) return null
  const [target, p] = found
  const u = (fx - p.x) / p.w, v = (fy - p.y) / p.h
  if (u > 1 / 3 && u < 2 / 3 && v > 1 / 3 && v < 2 / 3) return { target, zone: 'center' }
  const sides = [['left', u], ['right', 1 - u], ['top', v], ['bottom', 1 - v]] as const
  return { target, zone: [...sides].sort((a, b) => a[1] - b[1])[0]![0] }
}

/** Предпросмотр — область, которую панель займёт после отпускания */
const preview = computed(() => {
  const d = drag.value
  if (!d?.started || !d.drop) return null
  const rect = panelRects(result(d.id, d.drop)).panels[d.id]
  return rect ? { rect, text: describe(d.drop) } : null
})

/** Перенос начинается с ручки или с шапки панели (StudyPanel получает эту функцию через provide) */
function startDrag(e: PointerEvent, id: string, from?: HTMLElement) {
  if (single.value || e.button !== 0 || panelIds(tree.value).length < 2) return
  e.preventDefault()
  const handle = from ?? (e.currentTarget as HTMLElement)
  try { handle.setPointerCapture(e.pointerId) } catch {}
  origin = { x: e.clientX, y: e.clientY }
  drag.value = { id, x: e.clientX, y: e.clientY, started: false }
  const move = (ev: PointerEvent) => {
    const d = drag.value
    if (!d) return
    if (!d.started && Math.hypot(ev.clientX - origin.x, ev.clientY - origin.y) < 4) return
    drag.value = { ...d, started: true, x: ev.clientX, y: ev.clientY, drop: hit(ev.clientX, ev.clientY) ?? undefined }
  }
  const finish = (commit: boolean) => {
    if (drag.value?.started) movedAt = Date.now()
    handle.removeEventListener('pointermove', move)
    handle.removeEventListener('pointerup', up)
    handle.removeEventListener('pointercancel', cancel)
    handle.removeEventListener('lostpointercapture', cancel)
    document.removeEventListener('keydown', key, true)
    stopDrag = undefined
    const d = drag.value
    drag.value = null
    if (commit && d?.started && d.drop) applyDrop(d.id, d.drop)
  }
  const up = () => finish(true)
  const cancel = () => finish(false)
  const key = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.preventDefault(); ev.stopPropagation(); finish(false); announcement.value = 'Перенос отменён' } }
  handle.addEventListener('pointermove', move)
  handle.addEventListener('pointerup', up)
  handle.addEventListener('pointercancel', cancel)
  // захват указателя потерян (ручку убрали из DOM, окно потеряло указатель) — pointerup уже не придёт
  handle.addEventListener('lostpointercapture', cancel)
  document.addEventListener('keydown', key, true)
  stopDrag = cancel
}

// ---------- меню раскладки на ручке: щелчок без переноса или Enter/пробел ----------
let movedAt = 0
const layoutMenu = ref<string>()
function gripClick(id: string) { if (Date.now() - movedAt > 300) layoutMenu.value = id }
function menuOpen(id: string, open: boolean) { layoutMenu.value = open ? id : layoutMenu.value === id ? undefined : layoutMenu.value }

provide('studyPanelDrag', { start: startDrag, enabled: computed(() => !single.value && panelIds(tree.value).length > 1) })

// ---------- разделители ----------
const resizing = ref(false)
function sepStyle(s: Separator) {
  return s.dir === 'row'
    ? { left: `calc(${s.rect.x * 100}% - 4px)`, top: `${s.rect.y * 100}%`, width: '8px', height: `${s.rect.h * 100}%` }
    : { left: `${s.rect.x * 100}%`, top: `calc(${s.rect.y * 100}% - 4px)`, width: `${s.rect.w * 100}%`, height: '8px' }
}
/** Длина группы в пикселях и минимальная доля одной части: не уже 280 и не ниже 240 px */
function extentOf(s: Separator) {
  const r = box.value?.getBoundingClientRect()
  const px = s.dir === 'row' ? (r?.width ?? 1000) * s.extent.w : (r?.height ?? 700) * s.extent.h
  return { px, min: Math.min(0.45, (s.dir === 'row' ? 280 : 240) / px) }
}
function resizeBy(s: Separator, delta: number) { tree.value = resizeSplit(tree.value, s.path, s.index, delta, extentOf(s).min) }
function startResize(e: PointerEvent, s: Separator) {
  e.preventDefault()
  const el = e.currentTarget as HTMLElement
  try { el.setPointerCapture(e.pointerId) } catch {}
  resizing.value = true
  let last = s.dir === 'row' ? e.clientX : e.clientY
  const { px } = extentOf(s)
  const move = (ev: PointerEvent) => {
    const pos = s.dir === 'row' ? ev.clientX : ev.clientY
    resizeBy(s, (pos - last) / px)
    last = pos
  }
  const end = () => { resizing.value = false; el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end) }
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', end)
  el.addEventListener('pointercancel', end)
}
</script>

<template>
  <div class="min-h-0 min-w-0 flex-1 bg-surface-container p-1">
    <div ref="box" class="relative h-full w-full" :class="{ 'select-none': drag?.started || resizing }">
      <div
        v-for="id in order" v-show="visible(id)" :key="id" data-panel
        class="student-identity absolute min-h-0 min-w-0 rounded-md"
        :class="[{ 'student-active': id === active && !single, 'opacity-50': drag?.started && drag.id === id }, drag || resizing ? '' : 'transition-[left,top,width,height] duration-200 ease-[cubic-bezier(.2,0,0,1)]']"
        :style="{ ...studentStyle(props.colors?.[id], id), ...panelStyle(id) }"
      >
        <div class="relative h-full">
          <template v-if="!single && order.length > 1">
            <DragHandle
              class="absolute top-2 left-0 z-20 !h-8 !w-5 cursor-grab touch-none"
              :label="`Раскладка панели ${name(id)}: перетащите или нажмите для меню`" aria-haspopup="menu" :aria-expanded="layoutMenu === id"
              @pointerdown="startDrag($event, id)" @click="gripClick(id)"
            />
            <!-- меню открывается щелчком по ручке; якорь — невидимый элемент на её месте (сама ручка занята переносом) -->
            <UiMenu :open="layoutMenu === id" align="start" :label="`Раскладка: ${name(id)}`" @update:open="(v: boolean) => menuOpen(id, v)">
              <template #trigger><span class="pointer-events-none absolute top-2 left-0 h-8 w-5" aria-hidden="true" tabindex="-1" /></template>
              <UiMenuItem v-for="o in order.filter((o) => o !== id)" :key="o" icon="move" @select="apply(id, o, 'center')">Поменять местами · {{ name(o) }}</UiMenuItem>
              <div class="my-1 border-t border-outline-variant" role="separator" />
              <UiMenuItem @select="apply(id, 'root', 'left')">На всю высоту слева</UiMenuItem>
              <UiMenuItem @select="apply(id, 'root', 'right')">На всю высоту справа</UiMenuItem>
              <UiMenuItem @select="apply(id, 'root', 'top')">На всю ширину сверху</UiMenuItem>
              <UiMenuItem @select="apply(id, 'root', 'bottom')">На всю ширину снизу</UiMenuItem>
            </UiMenu>
          </template>
          <slot :id="id" :visible="visible(id)" />
        </div>
      </div>

      <template v-if="!single">
        <div
          v-for="(s, i) in rects.separators" :key="`${s.path.join('.')}:${s.index}:${i}`"
          role="separator" tabindex="0" :aria-orientation="s.dir === 'row' ? 'vertical' : 'horizontal'"
          :aria-label="s.dir === 'row' ? 'Ширина панелей' : 'Высота панелей'"
          class="absolute z-30 touch-none rounded-full outline-none hover:bg-primary/12 focus-visible:bg-primary/12"
          :class="s.dir === 'row' ? 'cursor-col-resize' : 'cursor-row-resize'" :style="sepStyle(s)"
          @pointerdown="startResize($event, s)"
          @keydown.left.prevent="s.dir === 'row' && resizeBy(s, -0.02)" @keydown.right.prevent="s.dir === 'row' && resizeBy(s, 0.02)"
          @keydown.up.prevent="s.dir === 'column' && resizeBy(s, -0.02)" @keydown.down.prevent="s.dir === 'column' && resizeBy(s, 0.02)"
        />
      </template>

      <!-- предпросмотр места: та область, которую займёт панель после отпускания.
           Появляется (проявление + лёгкий рост), между зонами переезжает, исчезает быстрее, чем появилась -->
      <Transition name="pop">
        <div
          v-if="preview" aria-hidden="true"
          class="drop-zone pointer-events-none absolute z-40 grid place-items-center rounded-md border-2 border-primary bg-primary/12"
          :style="place(preview.rect)"
        >
          <span class="max-w-[90%] truncate rounded-full bg-primary px-3 py-1 text-label-large text-on-primary shadow-elev-2">{{ preview.text }}</span>
        </div>
      </Transition>
    </div>

    <Teleport to="body">
      <Transition name="pop"><div
        v-if="drag?.started" aria-hidden="true"
        class="student-identity student-border pointer-events-none fixed z-snackbar origin-top-left flex items-center gap-2 rounded-full border-2 bg-surface-container-high py-1 pr-3 pl-2 text-label-large text-on-surface shadow-elev-3"
        :style="{ ...studentStyle(props.colors?.[drag.id], drag.id), left: `${drag.x + 14}px`, top: `${drag.y + 14}px` }"
      ><MaterialIcon name="grip" class="!size-4 text-on-surface-variant" /><span class="student-name">{{ name(drag.id) }}</span></div></Transition>
    </Teleport>
    <p class="sr-only" aria-live="polite">{{ announcement }}</p>
  </div>
</template>

<style>
/* Зона переноса: переезд между зонами — та же кривая M3, что у остальных переходов */
.drop-zone { transition: left .15s cubic-bezier(.2, 0, 0, 1), top .15s cubic-bezier(.2, 0, 0, 1), width .15s cubic-bezier(.2, 0, 0, 1), height .15s cubic-bezier(.2, 0, 0, 1); }
/* появление и исчезновение — общий <Transition name="pop"> из main.css */
@media (prefers-reduced-motion: reduce) {
  .drop-zone { transition: none; }
}
</style>
