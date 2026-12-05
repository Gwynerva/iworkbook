<script setup lang="ts">
// Подсказки M3 для всего сайта — одна на приложение (в UiHost). Правило: подсказку задают обычным title у любого
// элемента; системную подсказку браузера заменяет эта плашка. title при первом наведении переносится в data-tooltip,
// чтобы браузер не показал свою; если элемент потом меняет title («Ссылка скопирована»), подсказка обновляется.
// Повтор видимого текста не показывается, а полный текст обрезанного многоточием — показывается.
// Показ: мышь — через 400 мс наведения (на соседний элемент, пока подсказка видна, — сразу), клавиатура — сразу
// при фокусе, палец — долгим нажатием. Курсор ушёл — подсказка исчезает сразу; не дождалась показа — не покажется.
import { computePosition, flip, offset, shift } from '@floating-ui/dom'

const DELAY = 400
const SELECTOR = '[title], [data-tooltip]'

const text = ref('')
const pos = ref({ x: 0, y: 0, side: 'bottom' as 'top' | 'bottom' })
const tip = ref<HTMLElement>()
type Via = 'mouse' | 'focus' | 'touch'
/** Подсказка видна у этого элемента */
let anchor: HTMLElement | null = null
/** Ждём задержку перед показом у этого элемента */
let pending: HTMLElement | null = null
let via: Via = 'mouse'
let showTimer: ReturnType<typeof setTimeout> | undefined, hideTimer: ReturnType<typeof setTimeout> | undefined
let hiddenAt = 0
let observer: MutationObserver | undefined

/**
 * title → data-tooltip (браузер больше не покажет свою подсказку); у элемента остаётся доступное имя.
 * aria-label, созданный здесь из title, помечен data-tooltip-label и следует за новым title; свой aria-label элемента не трогаем.
 */
function adopt(el: HTMLElement) {
  const title = el.getAttribute('title')
  if (title !== null) {
    if (title) el.dataset.tooltip = title
    else delete el.dataset.tooltip
    el.removeAttribute('title')
    const generated = el.dataset.tooltipLabel !== undefined
    if (generated && !title) { el.removeAttribute('aria-label'); delete el.dataset.tooltipLabel }
    else if (title && (generated || (!el.getAttribute('aria-label') && !el.textContent?.trim()))) { el.setAttribute('aria-label', title); el.dataset.tooltipLabel = '' }
  }
  return el.dataset.tooltip || ''
}
const norm = (s: string) => s.replace(/\s+/g, ' ').trim()
const clipped = (el: Element) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
/** Текст подсказки, если её стоит показать: повтор видимого и не обрезанного текста не нужен */
function tooltipText(el: HTMLElement) {
  const value = adopt(el)
  if (!value) return ''
  const visible = norm(el.innerText || el.textContent || '')
  if (visible && norm(value) === visible && !clipped(el) && ![...el.querySelectorAll('*')].some(clipped)) return ''
  return value
}
function target(e: Event) {
  const el = (e.target as Element | null)?.closest?.<HTMLElement>(SELECTOR)
  return el && !el.matches(':disabled') ? el : null
}

async function place() {
  if (!anchor || !tip.value) return
  const r = await computePosition(anchor, tip.value, { placement: 'bottom', strategy: 'fixed', middleware: [offset(6), flip({ padding: 8 }), shift({ padding: 8 })] })
  pos.value = { x: r.x, y: r.y, side: r.placement.startsWith('top') ? 'top' : 'bottom' }
}
/** Курсор (или фокус) всё ещё на элементе — иначе показывать поздно */
function stillThere(el: HTMLElement, how: Via) {
  if (!el.isConnected) return false
  if (how === 'mouse') return el.matches(':hover')
  if (how === 'focus') return document.activeElement === el
  return true
}
function cancel() { clearTimeout(showTimer); pending = null }
function hide() {
  cancel(); clearTimeout(hideTimer)
  if (!text.value) return
  text.value = ''; anchor = null; observer?.disconnect(); hiddenAt = Date.now()
}
async function open(el: HTMLElement, how: Via) {
  pending = null
  if (!stillThere(el, how)) return
  const value = tooltipText(el)
  if (!value) { hide(); return }
  clearTimeout(hideTimer)
  anchor = el; via = how; text.value = value
  observer?.disconnect()
  observer = new MutationObserver(() => { if (anchor !== el) return; const next = tooltipText(el); if (next) { text.value = next; nextTick(place) } else hide() })
  observer.observe(el, { attributes: true, attributeFilter: ['title'] })
  await nextTick()
  place()
}
function start(el: HTMLElement, how: Via) {
  cancel()
  adopt(el)
  // подсказка видна (или только что была) — следующая без задержки, как в M3
  if (how !== 'mouse' || text.value || Date.now() - hiddenAt < 120) { open(el, how); return }
  pending = el
  showTimer = setTimeout(() => { if (pending === el) open(el, how) }, DELAY)
}

// ---------- мышь ----------
function over(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  const el = target(e)
  if (!el) { if (pending) cancel(); return }
  if (el === anchor || el === pending) return
  if (anchor) hide()
  start(el, 'mouse')
}
function out(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  const next = e.relatedTarget as Node | null
  if (pending && !pending.contains(next)) cancel()
  if (anchor && via === 'mouse' && !anchor.contains(next)) hide()
}
/** Страховка от пропущенных событий: курсор не над элементом подсказки — убрать её и отменить ожидание */
function move(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  if (pending && !pending.matches(':hover')) cancel()
  if (anchor && via === 'mouse' && (!anchor.isConnected || !anchor.matches(':hover'))) hide()
}

// ---------- клавиатура ----------
function focusIn(e: FocusEvent) {
  const el = target(e)
  if (el?.matches(':focus-visible')) start(el, 'focus')
}
function focusOut(e: FocusEvent) {
  const el = e.target as HTMLElement
  if (pending === el) cancel()
  if (anchor === el && via === 'focus') hide()
}
function key(e: KeyboardEvent) { if (e.key === 'Escape') hide() }

// ---------- долгое нажатие пальцем ----------
let press: ReturnType<typeof setTimeout> | undefined, pressed = false
function down(e: PointerEvent) {
  hide() // любое нажатие убирает подсказку
  if (e.pointerType === 'mouse') return
  const el = target(e)
  clearTimeout(press); pressed = false
  if (el) press = setTimeout(() => { pressed = true; adopt(el); open(el, 'touch') }, 450)
}
function up(e: PointerEvent) {
  if (e.pointerType === 'mouse') return
  clearTimeout(press)
  if (pressed) { clearTimeout(hideTimer); hideTimer = setTimeout(hide, 1500) }
}
/** После долгого нажатия палец отпускают — это не нажатие кнопки */
function click(e: MouseEvent) {
  if (!pressed) return
  pressed = false
  e.preventDefault(); e.stopPropagation()
}

const listeners: [EventTarget, string, EventListener][] = [
  [document, 'pointerover', over as EventListener], [document, 'pointerout', out as EventListener], [document, 'pointermove', move as EventListener],
  [document, 'focusin', focusIn as EventListener], [document, 'focusout', focusOut as EventListener],
  [document, 'pointerdown', down as EventListener], [document, 'pointerup', up as EventListener], [document, 'pointercancel', up as EventListener],
  [document, 'click', click as EventListener], [document, 'keydown', key as EventListener],
  [document, 'scroll', hide as EventListener], [window, 'blur', hide as EventListener],
]
// Элемент, уже отдавший title подсказке, сменил его («Ссылка скопирована»): сразу переносим новый — вместе с aria-label
const titles = import.meta.client ? new MutationObserver((records) => {
  for (const r of records) {
    const el = r.target as HTMLElement
    if (el.dataset.tooltip !== undefined && el.hasAttribute('title')) adopt(el)
  }
}) : undefined
onMounted(() => {
  for (const [t, name, fn] of listeners) t.addEventListener(name, fn, { capture: true, passive: name === 'scroll' || name === 'pointermove' })
  titles?.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['title'] })
})
onBeforeUnmount(() => { for (const [t, name, fn] of listeners) t.removeEventListener(name, fn, { capture: true }); observer?.disconnect(); titles?.disconnect(); cancel(); clearTimeout(hideTimer); clearTimeout(press) })
</script>

<template>
  <Teleport to="body">
    <Transition name="pop">
      <div
        v-if="text" ref="tip" role="tooltip" class="ui-tooltip pointer-events-none fixed top-0 left-0 z-snackbar max-w-60 rounded-xs bg-inverse-surface px-2 py-1 text-body-small text-inverse-on-surface"
        :class="pos.side === 'top' ? 'origin-bottom' : 'origin-top'"
        :style="{ translate: `${pos.x}px ${pos.y}px` }"
      >{{ text }}</div>
    </Transition>
  </Teleport>
</template>
