<script setup lang="ts">
import { blockDefinition, blockTitle } from '#shared/blocks/registry'
import { studentStyle } from '#shared/students'
import { samePosition } from '#shared/viewport'
import type { ViewportPosition } from '#shared/types'
import BlockActions from './BlockActions.vue'
import { sectionSummaries } from '#shared/progress'
import { isExercise } from '#shared/exercise'
import { plural } from '#shared/plural'
import { fromViewBlock } from '#shared/search'
import { dateShort, homeworkPending as countPending, localDate } from '#shared/homework'
import type { HomeworkForm } from './HomeworkDialog.vue'
import {
  BLOCK_LABELS,
  type HighlightColor,
  type HomeworkItem,
  type ViewBlock,
  type VisibleBlock,
  type Participant,
} from '#shared/types'

/** embedded — компактный вид для панели на рабочем столе урока.
 * copyId и code читаются один раз (комната подключается при создании): при смене ученика родитель
 * пересоздаёт компонент (StudyPanel — :key, страница ученика — новый маршрут) */
const props = withDefaults(defineProps<{ copyId?: string; code?: string; embedded?: boolean; highlighterTool?: string | null; scale?: number; viewVisible?: boolean }>(), { viewVisible: true })

const { state, status: roomStatus, fatal, lastError, participants, send, answer, highlight: markWords, reset, samplePulse, requestPulse } = useRoom({
  copy: props.copyId,
  code: props.code,
})
if (!props.embedded) useWorkbookFavicon(() => state.value?.icon)
const emit = defineEmits<{ close: []; navigate: [] }>()
const root = ref<HTMLElement>()
const tabsId=useId()
const tab=defineModel<'workbook'|'homework'>('tab',{default:'workbook'})
const scrollPositions={workbook:0,homework:0}
let tabEpoch=0
watch(tab,async(next,previous)=>{const surface=root.value?.closest<HTMLElement>('[data-scroll-surface]');if(surface)scrollPositions[previous]=surface.scrollTop;const epoch=++tabEpoch;await nextTick();if(epoch===tabEpoch)surface?.scrollTo({top:scrollPositions[next],behavior:'instant'})})
const viewScale = useStoredNumber('scale:copies', 100)

const teacher = computed(() => state.value?.role === 'teacher')
const byId = computed(() => new Map((state.value?.blocks ?? []).map((b) => [b.id, b])))
const mainBlocks = computed(() => (state.value?.blocks ?? []).filter((b) => teacher.value || !b.hidden))
const mainById = computed(() => new Map(mainBlocks.value.map((b) => [b.id, b])))
const exercises = computed(() => (state.value?.blocks||[]).filter((b) => isExercise(b.type)))
const { confirm } = useDialogs()
const { attempt } = useApi()
/** Поиск в оглавлении: всё, что видно в этой тетради, — блоки тетради и скрытые блоки, заданные в ДЗ */
const searchIndex = computed(() => (state.value?.blocks ?? [])
  .filter((b) => !b.hidden || teacher.value || homeworkOf.value.has(b.id))
  .map(fromViewBlock))
async function openFound(id: string) {
  emit('navigate')
  await openBlock(id)
}
const overview = ref(false)
async function openSection(id: string) { emit('navigate');overview.value=false;tab.value='workbook';await nextTick();await go(id) }
async function openBlock(id:string){
 overview.value=false
 const block=byId.value.get(id),hw=homework.value.find(h=>h.blockId===id)
 if(block?.hidden&&hw){await openHomework(hw.id);return}
 tab.value='workbook';await nextTick();await openFoundBlock(id)
}
const hwPanel=ref<InstanceType<typeof import('./HomeworkPanel.vue').default>>()
/** Открыть вкладку ДЗ на задании: раскрыть его дату и строку и прокрутить к нему */
async function openHomework(hwId?:string){
 overview.value=false;tab.value='homework'
 const h=homework.value.find(h=>h.id===hwId)
 if(!h)return
 await nextTick();await hwPanel.value?.reveal(h.id)
 jumpToElement(root.value?.querySelector<HTMLElement>(`[data-hw-id="${CSS.escape(h.id)}"]`))
}
/** Текстовые пункты ДЗ не привязаны к блоку; остальные показываются, пока блок доступен */
const homework = computed(() => (state.value?.homework ?? []).filter((h) => !h.blockId || byId.value.has(h.blockId)))
// Пересчитывается с каждым новым состоянием, чтобы открытая с вечера вкладка не застряла во вчерашнем дне
const today = computed(() => { void state.value; return localDate() })
/** Задание, к которому ведёт плашка «В ДЗ» у блока: ближайшее предстоящее, иначе любое */
const homeworkOf = computed(() => {
 const lists = new Map<string, HomeworkItem[]>()
 for (const h of homework.value) if (h.blockId) lists.set(h.blockId, [...(lists.get(h.blockId) ?? []), h])
 return new Map([...lists].map(([blockId, list]) => [blockId, list.filter((h) => h.due && h.due >= today.value).sort((a, b) => a.due!.localeCompare(b.due!))[0] ?? list[0]!]))
})

/** Блок, для которого открыто окно «В ДЗ» */
const assigning=ref<ViewBlock|null>(null)
function assign(blockId:string){assigning.value=byId.value.get(blockId)??null}
async function submitAssign(form:HomeworkForm){
 const block=assigning.value
 assigning.value=null
 // Остаёмся в тетради: за урок обычно добавляют несколько заданий подряд
 if(block)await act({type:'hwAdd',blockId:block.id,due:form.due,group:form.group,note:form.note})
}
const sectionTitleOf=(blockId:string)=>{const id=sectionOf.value.get(blockId);return sections.value.find(s=>s.id===id)?.title}
async function act(body: Record<string, unknown>) {
  return attempt(() => $fetch(`/api/copies/${state.value!.copy.id}/action`, { method: 'POST', body }))
}

// ---------- сводка ----------

function status(b: ViewBlock) {
  const s = state.value?.states[b.id]
  if (s?.done) return { label: 'готово', cls: 'bg-success-container text-on-success-container' }
  if (s?.started) return { label: 'в работе', cls: 'bg-warning-container text-on-warning-container' }
  return { label: 'не начато', cls: 'bg-surface-container text-on-surface-variant' }
}
/** Состояние каждого упражнения — одно на отрисовку */
const statusOf = computed(() => new Map(exercises.value.map((b) => [b.id, status(b)])))

const summary = computed(() => {
  const list = exercises.value.filter(b=>!b.hidden||state.value?.homework.some(h=>h.blockId===b.id))
  const done = list.filter((b) => state.value?.states[b.id]?.done).length
  return { total: list.length, done }
})
const progress = computed(() => summary.value.total ? Math.round(summary.value.done / summary.value.total * 100) : 0)
const homeworkProgress = computed(() => homework.value.length ? Math.round(homework.value.filter((h) => h.done).length / homework.value.length * 100) : 0)
const sectionProgress = computed(() => sectionSummaries(state.value))
/** Подробно по упражнениям для экрана статистики: подряд, с заголовком раздела первого уровня перед его упражнениями */
const exerciseRows = computed(() => {
  const inHomework = new Set(homework.value.map((h) => h.blockId))
  const sectionByBlock = new Map<string, string>()
  for (const s of sectionProgress.value) for (const id of s.blockIds) sectionByBlock.set(id, s.title || 'Раздел')
  const rows: { id: string; code?: string; title: string; section?: string; status: ReturnType<typeof status>; score?: { correct: number; wrong: number; total: number }; homework: boolean }[] = []
  let last: string | undefined
  for (const b of exercises.value) {
    if (b.hidden && !inHomework.has(b.id)) continue
    const section = sectionByBlock.get(b.id)
    const sc = state.value?.states[b.id]?.score
    rows.push({ id: b.id, code: b.code, title: blockTitle(b), section: section !== last ? section : undefined, status: statusOf.value.get(b.id)!, score: sc && sc.total ? { correct: sc.correct, wrong: sc.wrong, total: sc.total } : undefined, homework: inHomework.has(b.id) })
    last = section
  }
  return rows
})

// Visible content is transient presence; no pointer coordinates are transmitted.
const viewport = useViewportPresence(root, () => !overview.value && props.viewVisible !== false)

function recordInteraction(event: Event) {
  if (viewport.record(event)) requestPulse()
}
const studentPresence = computed(() => participants.value.find(p => p.role === 'student' && p.id === state.value?.copy.id))
function focusClasses(blockId: string, hwId?: string) {
  const local = viewport.focus.value?.target
  const teacherFocus = teacher.value ? local : teacherPresence.value?.viewport?.focus?.target
  const studentFocus = teacher.value ? studentPresence.value?.viewport?.focus?.target : local
  const matches = (p?: VisibleBlock) => !!p && p.blockId === blockId && p.hwId === hwId
  return { 'teacher-focus': matches(teacherFocus), 'student-focus': matches(studentFocus) }
}
const teacherPresence = computed(() => participants.value.find((p) => p.role === 'teacher'))
async function jumpToTeacher(p: Participant) {
  if (p.role !== 'teacher' || !p.viewport?.primary) return
  overview.value = false
  await nextTick()
  // Наблюдение (StudyPanel) тоже вызывает jumpTo, но непрерывно — кольцо только у разового перехода по кнопке
  await jumpSnapshot(p.viewport, undefined, true)
}
samplePulse(() => ({ viewport: viewport.collect() }))

// ---------- маркер ----------

const localHighlighter = ref<string | null>(null)
const highlighter = computed({ get: () => props.embedded ? props.highlighterTool ?? null : localHighlighter.value, set: (v) => { localHighlighter.value = v } })

function highlight(blockId: string, from: number, to: number, color: string | null) {
  const s = state.value?.states[blockId]
  if (!teacher.value && s?.done) return
  markWords(blockId, from, to, color as HighlightColor | null)
}

/** Начать упражнение заново: ответы стираются, пометки маркером остаются */
async function restart(blockId: string) {
  const b = byId.value.get(blockId)
  if (!b) return
  const ok = await confirm({ title: 'Начать упражнение заново?', text: `Все ответы в упражнении «${blockTitle(b)}» будут стёрты. Пометки маркером останутся.`, confirmLabel: 'Начать заново', danger: true })
  if (ok) reset(blockId)
}

// ---------- ученику нельзя вставлять и копировать текст ----------

function blockStudent(e: Event) {
  if (!teacher.value) e.preventDefault()
}

function onBeforeInput(e: InputEvent) {
  // Вставка, перетаскивание и подстановки клавиатуры телефона (автозамена, подсказки)
  if (!teacher.value && /^insert(FromPaste|FromDrop|FromYank|Replacement|FromPasteAsQuotation)/.test(e.inputType)) e.preventDefault()
}

// ---------- разделы ----------

// Разделы и компактный вид блоков: учителю блоки по умолчанию показываются одной строкой, ученику — развёрнутыми
const { sections, sectionOf, isCollapsed, folded, toggle, setAll, go, active, compact, revealBlock, openBlock: openFoundBlock, navItems } = useBlockFolding({
  blocks: () => mainBlocks.value,
  storageKey: () => `${teacher.value ? 't' : 's'}:${state.value?.copy.id ?? props.code ?? props.copyId}`,
  root,
  compactByDefault: () => teacher.value,
  code: (id) => mainById.value.get(id)?.code,
  note: (s): string => sectionNotes.value.get(s.id) ?? '',
  muted: (id) => mainById.value.get(id)?.hidden,
})
const visibleMainBlocks = computed(() => mainBlocks.value.filter((block) => !folded(block.id)))

/** Сколько упражнений раздела готово, например «2/5» */
const sectionNotes: ComputedRef<Map<string, string>> = computed(() => new Map(sections.value.map((s): [string, string] => {
  const ex = s.blockIds.map((id) => mainById.value.get(id)).filter((b) => !!b && isExercise(b.type))
  return [s.id, ex.length ? `${ex.filter((b) => state.value?.states[b!.id]?.done).length}/${ex.length}` : '']
})))

/** «Готово» учителя засчитывает упражнение; пометка «Сделано» в ДЗ живёт отдельно */
function setDone(blockId: string, done: boolean) { send({ t: 'done', blockId, done }) }

async function jumpSnapshot(snapshot: ViewportPosition, current = () => true, highlight = false) {
  const primary = snapshot.primary
  const candidates = primary ? [primary, ...snapshot.blocks.filter(b => !samePosition(b, primary))] : snapshot.blocks
  for (const candidate of candidates) {
    if (!current()) break
    if (await jumpTo(candidate, current, highlight)) return true
  }
  return false
}
async function jumpTo(target:VisibleBlock,current:()=>boolean=()=>true, highlight=false){
 if(!current())return false
 if (target.scope === 'homework' ? !homework.value.some(h => h.id === target.hwId) : !mainById.value.has(target.blockId)) return false
 overview.value=false;tab.value=target.scope==='homework'?'homework':'workbook';await nextTick()
 // В ДЗ задание может быть в свёрнутой дате; строку раскрываем, только если нужно место внутри неё
 if(target.scope==='homework'){if(target.hwId)await hwPanel.value?.reveal(target.hwId,!!target.offset || target.progress > 0);return viewport.jump(target,undefined,current,highlight)}
 const revealTarget = mainById.value.get(target.blockId)?.type === 'section' ? (id:string) => revealBlock(id, false) : revealBlock
 return viewport.jump(target,revealTarget,current,highlight)
}
const homeworkPending=computed(()=>countPending(homework.value,today.value))
const studentPageTitle = computed(() => {
  if (fatal.value) return 'Тетрадь недоступна'
  const alias = state.value?.copy.alias
  if (overview.value) return pageTitle('Статистика', alias)
  if (tab.value === 'homework') return pageTitle('ДЗ', alias)
  return pageTitle('Тетрадь', alias, state.value?.teacherName)
})
const compactAll = computed(() => tab.value === 'homework' ? hwPanel.value?.allCompact ?? true : compact.all.value)
const compactDisabled = computed(() => tab.value === 'homework' && !hwPanel.value?.canCompact)
function setCompact(value: boolean) {
  if (tab.value === 'homework') hwPanel.value?.setCompact(value)
  else compact.setAll(value)
}
defineExpose({ studentPageTitle, overview, tabsId,tab,homeworkPending,openHomework, openBlock, sections, setAll, compactAll, compactDisabled, setCompact, go:openSection, ready: computed(() => !!state.value), progress, jumpTo, jumpSnapshot })
</script>

<template>
  <div
    ref="root" class="student-identity"
    :style="state && studentStyle(state.copy.color, state.copy.id)"
    @click.capture="recordInteraction" @pointerup.capture="highlighter && recordInteraction($event)"
    @keydown.capture="recordInteraction" @input.capture="recordInteraction"
    :class="[embedded ? '' : 'min-h-dvh', { 'student-guard': state && !teacher }]"
    :spellcheck="teacher ? 'true' : 'false'"
    lang="ru"
    @paste.capture="blockStudent"
    @copy.capture="blockStudent"
    @cut.capture="blockStudent"
    @drop.capture="blockStudent"
    @dragstart.capture="(e: DragEvent) => !(e.target as Element).closest?.('[draggable=true]') && blockStudent(e)"
    @contextmenu="blockStudent"
    @beforeinput.capture="onBeforeInput"
  >
    <div v-if="fatal" class="card text-center text-on-surface-variant">{{ fatal }}</div>
    <div v-else-if="!state" class="grid place-items-center py-20"><UiSpinner size="lg" /></div>

    <template v-else>
      <p v-if="roomStatus === 'reconnecting'" class="bg-warning-container px-4 py-2 text-body-medium text-on-warning-container" role="status">Восстанавливаем подключение…</p>

      <!-- шапка -->
      <WorkspaceHeader v-if="!embedded" :back="teacher" class="sticky top-0 z-sticky" data-presence-occlusion>
        <template #title><BrandTitle :teacher-name="state.teacherName" :icon="state.icon" :title="teacher ? state.title : state.copy.alias" /></template>
        <template v-if="!teacher" #participants><span class="hidden shrink-0 text-label-large font-bold sm:inline" :class="teacherPresence?.active ? 'text-success' : 'text-on-surface-variant'" role="status">{{ teacherPresence?.active ? 'Учитель в тетради' : 'Учитель не в сети' }}</span></template>

        <template #settings>
            <button class="icon-btn" :aria-pressed="overview" :class="{ 'bg-secondary-container !text-on-secondary-container [--ring-track:var(--md-surface)]': overview }" :title="`${overview ? 'Вернуться к заданиям' : 'Статистика'}: выполнено ${progress}%`" :aria-label="`${overview ? 'Вернуться к заданиям' : 'Статистика'}: выполнено ${progress}%`" @click="overview = !overview"><UiProgressRing :value="progress" :size="36" :stroke="2.5"><MaterialIcon name="stats" class="!size-4.5" /></UiProgressRing></button>
          <DisplaySettings v-model:scale="viewScale" />
        </template>
        <template #modes>
          <CompactToggle class="tool-button" :all="compactAll" :disabled="compactDisabled" @click="setCompact(!compactAll)" />
          <WorkbookTabs :id-prefix="tabsId" v-model="tab" :pending="homeworkPending" @update:model-value="overview=false" />
        </template>
        <template #tools>
          <button class="tool-button" :disabled="!teacherPresence?.viewport?.primary" :title="teacherPresence?.last ? 'Последнее место учителя' : 'К месту учителя'" aria-label="К месту учителя" @click="teacherPresence && jumpToTeacher(teacherPresence)"><MaterialIcon name="school" /><span class="hidden sm:inline">{{teacherPresence?.last ? 'Последнее место':'К учителю'}}</span></button>
          <div class="hidden sm:block"><MarkerTools v-model="highlighter" /></div>
          <UiPopover label="Маркеры" content-class="!px-3 !py-2">
            <template #trigger><button class="tool-button sm:hidden" :class="{on:!!highlighter}" title="Маркеры" aria-label="Маркеры"><MaterialIcon name="palette" /></button></template>
            <MarkerTools v-model="highlighter" />
          </UiPopover>
        </template>
      </WorkspaceHeader>
      <TocLayout :items="navItems" :active="active" :search="searchIndex" :min-content="embedded ? 560 : 640" @go="openSection" @open="openFound">
      <div :class="embedded ? 'py-3' : 'mx-auto w-full max-w-4xl py-4'" :style="{ zoom: (embedded ? scale || viewScale : viewScale) / 100 }">

      <div><div class="min-w-0">
      <section v-if="overview" class="card mb-6 space-y-6 p-6">
        <div><h2 class="text-title-large text-on-surface">Статистика тетради</h2><p class="text-body-medium text-on-surface-variant">{{ state.copy.alias }}</p></div>
        <div class="text-display-small font-medium text-primary">{{ progress }}%</div>
        <div class="h-1.5 overflow-hidden rounded-full bg-secondary-container"><div class="h-full rounded-full bg-primary transition-[width]" :style="{ width: `${progress}%` }" /></div>
        <p class="text-body-medium text-on-surface-variant">Выполнено {{ summary.done }} из {{ summary.total }} {{ plural(summary.total, ['доступного упражнения', 'доступных упражнений', 'доступных упражнений']) }}.</p>
        <div v-for="s in sectionProgress" :key="s.id" class="space-y-1.5 text-body-medium">
          <div class="flex justify-between gap-3"><button class="state-layer -mx-1 min-w-0 rounded-xs px-1 text-left font-medium text-on-surface [overflow-wrap:anywhere]" @click="openSection(s.id)">{{ s.title }}</button><span class="shrink-0 text-on-surface-variant">{{ s.percent }}% · {{ s.done }}/{{ s.total }}</span></div>
          <div class="h-1 overflow-hidden rounded-full bg-secondary-container"><div class="h-full rounded-full bg-primary" :style="{ width: `${s.percent}%` }" /></div>
        </div>
        <div class="border-t border-outline-variant pt-4 text-body-medium text-on-surface-variant"><strong class="text-title-small font-medium text-on-surface">Домашнее задание: {{ homeworkProgress }}%</strong><p>Помечено «Сделано»: {{ homework.filter((h) => h.done).length }} из {{ homework.length }}. К ближайшему занятию осталось: {{ homeworkPending }}.</p></div>
        <div v-if="exerciseRows.length" class="border-t border-outline-variant pt-4">
          <h3 class="text-title-small font-medium text-on-surface">По упражнениям</h3>
          <ul class="mt-2 -mx-2">
            <template v-for="r in exerciseRows" :key="r.id">
              <li v-if="r.section" class="px-2 pt-3 pb-1 text-label-medium text-on-surface-variant">{{ r.section }}</li>
              <li><button class="list-row min-h-10 gap-3 rounded-md py-1.5 text-left text-body-medium" @click="openBlock(r.id)">
                <span class="min-w-12 shrink-0 whitespace-nowrap text-primary tabular-nums">{{ r.code }}</span>
                <span class="min-w-0 flex-1 truncate text-on-surface">{{ r.title }}</span>
                <span v-if="r.homework" class="tag shrink-0">ДЗ</span>
                <span v-if="r.score" class="hidden shrink-0 text-label-medium text-on-surface-variant tabular-nums sm:inline" :title="`Верно ${r.score.correct} из ${r.score.total}, ошибок ${r.score.wrong}`">{{ r.score.correct }}/{{ r.score.total }}<template v-if="r.score.wrong"> · <span class="text-error">−{{ r.score.wrong }}</span></template></span>
                <span class="shrink-0 rounded-xs px-2 py-0.5 text-label-small" :class="r.status.cls">{{ r.status.label }}</span>
              </button></li>
            </template>
          </ul>
        </div>
      </section>
      <div v-if="!overview">
      <!-- маркер: пометки, чтобы обратить внимание -->
      <p v-if="lastError" class="mb-4 rounded-md bg-error-container px-4 py-3 text-body-medium text-on-error-container" role="alert">{{ lastError }}</p>

      <!-- блоки -->
      <div v-show="tab==='workbook'" role="tabpanel" :id="`${tabsId}-workbook`" :aria-labelledby="`${tabsId}-workbook-tab`" class="learning-layout workbook-blocks">
        <template v-for="b in visibleMainBlocks" :key="b.id">
          <!-- заголовок раздела: щелчок сворачивает и разворачивает раздел -->
          <div
            v-if="b.type === 'section'"
            :id="`block-${b.id}`"
            :data-section-head="b.id" :data-view-block="b.id"
            :data-code="b.code"
            class="relative flex scroll-mt-16 flex-wrap items-center gap-2 rounded-md"
            :style="{ marginLeft: `${((b.level || 1) - 1) * 1.25}rem` }"
            :class="[focusClasses(b.id), { 'opacity-60': b.hidden }]"
          >
            <button class="state-layer -ml-2 flex min-w-0 flex-1 items-center gap-2 rounded-sm px-2 py-1 text-left text-title-large text-on-surface" :aria-expanded="!isCollapsed(b.id)" @click="toggle(b.id)">
              <MaterialIcon name="expand" class="row-chevron text-primary" :class="{ '-rotate-90': isCollapsed(b.id) }" />
              <span class="block-heading" :data-section-level="b.level || 1"><BlockNumber :code="b.code" :type="b.type" class="mr-2" />{{ b.title || 'Раздел' }}</span>
            </button>
            <span v-if="sectionNotes.get(b.id)" class="text-label-large text-on-surface-variant" title="Готово упражнений">{{ sectionNotes.get(b.id) }}</span>
            <span v-if="b.hidden && teacher" class="tag bg-surface-container-highest text-on-surface-variant">скрыт от ученика</span>
            <button v-if="teacher" class="block-action" :title="b.hidden ? 'Показать раздел' : 'Скрыть раздел'" :aria-label="b.hidden ? 'Показать раздел' : 'Скрыть раздел'" @click="act({ type: 'hide', blockId: b.id, hidden: !b.hidden })"><MaterialIcon :name="b.hidden ? 'visibility' : 'visibility_off'" /></button>
          </div>

          <article
            v-else
            :id="`block-${b.id}`"
            class="learning-block reading-block relative scroll-mt-14"
            :class="[focusClasses(b.id), { 'opacity-60': b.hidden, 'compact-block': compact.isCompact(b.id) }]"
            :data-view-block="b.id" :data-code="b.code"
          >
            <div class="flex flex-wrap items-center justify-between gap-2" :class="{ 'mb-3': !compact.isCompact(b.id) }">
              <h2 class="block-heading min-w-0 flex-1 text-on-surface">
                <button class="state-layer -ml-2 flex max-w-full items-center gap-1 rounded-sm py-0.5 pr-2 pl-0.5 text-left" :aria-expanded="!compact.isCompact(b.id)" :title="compact.isCompact(b.id) ? 'Развернуть блок' : 'Свернуть блок'" @click="compact.toggle(b.id)">
                  <MaterialIcon name="expand" class="row-chevron text-outline" :class="{ '-rotate-90': compact.isCompact(b.id) }" />
                  <span class="min-w-0 [overflow-wrap:anywhere]"><BlockNumber :code="b.code" :type="b.type" class="mr-2" />{{ blockTitle(b) }}</span>
                </button>
              </h2>
              <span class="flex flex-wrap items-center justify-end gap-1.5">
                <template v-if="compact.isCompact(b.id)">
                  <span v-if="b.title" class="tag bg-surface-container text-on-surface-variant">{{ BLOCK_LABELS[b.type] }}</span>
                  <span v-if="statusOf.get(b.id)" class="rounded-xs px-2 py-0.5 text-label-small" :class="statusOf.get(b.id)!.cls">{{ statusOf.get(b.id)!.label }}</span>
                </template>
                <span v-if="b.own?.kind==='old'" class="tag bg-warning-container text-on-warning-container" title="Прежняя версия задания: в неё уже вносились ответы">Прежняя версия</span><span v-else-if="b.own && teacher" class="tag bg-secondary-container text-on-secondary-container" title="Блок есть только у этого ученика">Личное</span>
                <button v-if="homeworkOf.get(b.id)" class="state-layer inline-flex h-6 items-center gap-1 whitespace-nowrap rounded-sm bg-tertiary-container px-2 text-label-medium font-medium text-on-tertiary-container" title="Перейти к заданию в ДЗ" @click="openHomework(homeworkOf.get(b.id)!.id)"><MaterialIcon name="homework" class="!size-3.5" />В ДЗ<template v-if="homeworkOf.get(b.id)!.due"> · {{ dateShort(homeworkOf.get(b.id)!.due!) }}</template></button>
                <span v-if="b.hidden" class="tag bg-surface-container-highest text-on-surface-variant">Скрыто</span>
              </span>
            </div>

            <template v-if="!compact.isCompact(b.id)">
            <BlockActions v-if="teacher" class="mb-3 border-b border-outline-variant pb-2" :hidden="b.hidden" :exercise="isExercise(b.type)" :manual="blockDefinition(b.type).manual" :feedback="b.feedback" @hide="act({ type: 'hide', blockId: b.id, hidden: !b.hidden })" @feedback="(mode) => act({ type: 'feedback', blockId: b.id, mode })" @homework="assign(b.id)" :in-homework="homeworkOf.has(b.id)" />

            <BlockComment v-if="teacher || b.comment" class="mb-3" :text="b.comment" :editable="teacher" @save="(text) => act({ type: 'comment', blockId: b.id, text })" />

            <BlockBody
              :block="b" :state="state.states[b.id]" :teacher="teacher" :highlighter="highlighter"
              @answer="(k, v) => answer(b.id, k, v)"
              @highlight="(f, t, c) => highlight(b.id, f, t, c)"
            />

            <!-- у ученика строка появляется, только когда в ней что-то есть: «Заново» или «Проверено» -->
            <div v-if="isExercise(b.type) && (teacher || state.states[b.id]?.started || state.states[b.id]?.done)" class="block-result mt-3 border-t border-outline-variant pt-2 text-body-medium">
              <span class="block-score text-on-surface-variant">
                <template v-if="teacher && state.states[b.id]?.score?.total">{{ scoreLabel(b.type, state.states[b.id]!.score!) }}</template>
              </span>
              <ReviewControls :teacher="teacher" :done="state.states[b.id]?.done" :started="state.states[b.id]?.started" @done="(d) => setDone(b.id, d)" @reset="restart(b.id)" />
            </div>
            </template>
          </article>

        </template>
      </div>

      <!-- домашнее задание -->
      <section v-show="tab==='homework'" role="tabpanel" :id="`${tabsId}-homework`" :aria-labelledby="`${tabsId}-homework-tab`">
        <HomeworkPanel
          ref="hwPanel" :focus-classes="focusClasses" :state="state" :teacher="teacher" :highlighter="highlighter" :by-id="byId" :homework="homework" :today="today"
          @act="act" @answer="answer" @highlight="highlight" @reset="restart" @open-block="openBlock"
          @done="(hwId, done) => send({ t: 'hwDone', hwId, done })"
        />
      </section>
      <HomeworkDialog
        v-if="assigning"
        heading="В домашнее задание" :subject="`${assigning.code || ''} ${blockTitle(assigning)}`" submit-label="Добавить"
        :fields="['due', 'group', 'note']" :items="homework" :copy-id="state.copy.id" :group-default="sectionTitleOf(assigning.id)" remember
        @submit="submitAssign" @close="assigning = null"
      />

      </div>

      </div>
      </div>
      </div>
      </TocLayout>

    </template>
  </div>
</template>
