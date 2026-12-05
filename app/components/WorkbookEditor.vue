<script setup lang="ts">
// Редактор тетради. Один и тот же редактор правит мастер-тетрадь и копию ученика (copyId):
// в копии мастер-блоки и прежние версии «С» показаны только для чтения, а личные блоки «Л»
// создаются, правятся, двигаются и удаляются. Сохранение явное — см. useDocEditor.
import type {SortableEvent,MoveEvent} from 'sortablejs'
import {moveBlock,blockRange,dropLabel,type BlockDrop} from '#shared/blockMoves'
import { canonical, normalizeBlock } from '#shared/blocks/canonical'
import { nextOwnNumber } from '#shared/blocks/copy'
import { blockTitle, sectionLevel } from '#shared/blocks/registry'
import type { Block, BlockType, CopyBlock } from '#shared/types'
import { blockNumbers } from '#shared/sections'
import { count, WORDS } from '#shared/plural'
import { fromBlock, type SearchDoc } from '#shared/search'
import type { WorkbookData } from './WorkbookZone.vue'

interface CopyData { id: string; alias: string; title: string; version: number; blocks: CopyBlock[]; withData: string[] }
interface Doc { title: string; blocks: CopyBlock[] }

// id и copyId читаются один раз, а документ берётся из workbook при создании: при смене тетради или копии
// WorkbookZone пересоздаёт редактор (:key), а свежий workbook (после чужих правок) правок здесь не трогает
const props = defineProps<{ id: string; copyId?: string; workbook: WorkbookData | null; scale?: number }>()
const id = props.id, copyId = props.copyId
const { confirm } = useDialogs()
const { attempt, notify } = useApi()

const copy = copyId ? await $fetch<CopyData>(`/api/copies/${copyId}/doc`).catch(() => null) : null
const missing = !props.workbook || (!!copyId && !copy)
// Редактор ссылки отмечает файл, которого на сайте уже нет
provide('availableFileIds', computed(() => props.workbook?.availableFileIds ?? []))
/** Блоки копии, в которые ученик уже внёс данные: их правка и удаление оставляют прежнюю версию «С» */
const withData = ref(new Set(copy?.withData))
let version = (copy ?? props.workbook)?.version ?? 0

// ---------- документ и сохранение ----------

// Канонический ключ блока — по одному вычислению на объект: правка заменяет блок новым объектом,
// поэтому ключ, запомненный за объектом, не устаревает, а пересчитывается только изменённый блок
const blockKeys = new WeakMap<object, string>()
function blockKey(b: CopyBlock) {
  const raw = toRaw(b)
  let key = blockKeys.get(raw)
  if (key === undefined) blockKeys.set(raw, (key = canonical({ ...normalizeBlock(b), own: b.own })))
  return key
}

const editor = useDocEditor<Doc>({
  initial: { title: props.workbook?.title ?? '', blocks: (copy ?? props.workbook)?.blocks ?? [] },
  // Документ — название (в копии его не правят) и ключи блоков по порядку; уровни разделов выравнивает watch ниже.
  // Мастер-блоки копии заблокированы, поэтому их ключ меняется только вместе с самим мастером
  canonical: (d) => `${copyId ? '' : d.title.trim()}\n${d.blocks.map(blockKey).join('\n')}`,
  async save(d) {
    if (copyId) {
      const r = await $fetch<CopyData>(`/api/copies/${copyId}/doc`, { method: 'PUT', body: { version, blocks: d.blocks } })
      version = r.version
      withData.value = new Set(r.withData)
      return { title: d.title, blocks: r.blocks }
    }
    // Ленту и шапку WorkbookZone обновит сообщение сервера workbookChanged
    const r = await $fetch<{ title: string; version: number; blocks: Block[] }>(`/api/workbooks/${id}`, { method: 'PUT', body: { version, title: d.title, blocks: d.blocks } })
    version = r.version
    return { title: r.title, blocks: r.blocks }
  },
  leaves: (to, from) => to.path !== from.path || to.query.copy !== from.query.copy,
})
const { dirty, saving, save } = editor
const title = computed({ get: () => editor.doc.value.title, set: (value) => { editor.doc.value.title = value } })
const blocks = computed<CopyBlock[]>({ get: () => editor.doc.value.blocks, set: (value) => { editor.doc.value.blocks = value } })
function saveKey(event: KeyboardEvent) { if ((event.ctrlKey || event.metaKey) && event.code === 'KeyS') { event.preventDefault(); void save() } }
onMounted(() => document.addEventListener('keydown', saveKey))
onBeforeUnmount(() => document.removeEventListener('keydown', saveKey))
// Пока идёт сохранение, блоки только для чтения (inert): ответ сервера заменяет документ целиком — в копии
// в нём могут появиться прежние версии «С», и правка поверх старого документа стёрла бы их следующим сохранением.
// Фокус, который inert снимает, после сохранения возвращается на место.
let focusBeforeSave: HTMLElement | null = null
watch(saving, async (on) => {
  if (on) { focusBeforeSave = document.activeElement as HTMLElement | null; return }
  const el = focusBeforeSave
  focusBeforeSave = null
  await nextTick()
  if (el?.isConnected && document.activeElement !== el) el.focus({ preventScroll: true })
})

// ---------- несохранённые правки на виду ----------
// Слева у блока цветная полоса: зелёная — новый, жёлтая — изменённый; удалённые блоки остаются
// на своих местах красными строками, и их можно вернуть. После сохранения пометки исчезают.

const savedKeys = computed(() => new Map(editor.saved.value.blocks.map((b) => [b.id, blockKey(b)])))
function change(b: CopyBlock): 'new' | 'changed' | undefined {
  const before = savedKeys.value.get(b.id)
  return before === undefined ? 'new' : before !== blockKey(b) ? 'changed' : undefined
}
/** Место блока, которого сейчас нет в тетради: сразу за ближайшим уцелевшим предшественником из сохранённого порядка */
const indices = computed(() => new Map(blocks.value.map((block, index) => [block.id, index])))
const removedAt = computed(() => {
  const places = new Map<number, CopyBlock[]>()
  let next = 0
  for (const block of editor.saved.value.blocks) {
    const index = indices.value.get(block.id)
    if (index !== undefined) {
      next = index + 1
      continue
    }
    const group = places.get(next)
    if (group) group.push(block)
    else places.set(next, [block])
  }
  return places
})
function restore(block: CopyBlock, index: number) {
  blocks.value.splice(index, 0, JSON.parse(JSON.stringify(block)))
}

function personal<B extends Block>(block: B): B & CopyBlock { return copyId ? { ...block, own: { kind: 'personal', n: nextOwnNumber(blocks.value, 'personal') } } : block }

// ---------- блоки ----------

const insertion = shallowRef<{ before: string | null; anchor: HTMLButtonElement } | null>(null)
function openPicker(before: string | null, anchor: HTMLButtonElement) {
  insertion.value = insertion.value?.anchor === anchor ? null : { before, anchor }
}

// ---------- разделы ----------

const rootEl = ref<HTMLElement>()
const numbers = computed(() => blockNumbers(blocks.value))
const { sections, isCollapsed, folded, toggle, reveal, active, compact, openBlock: openFound, navItems } = useBlockFolding({
  blocks: () => blocks.value,
  storageKey: () => (copyId ? `c:${copyId}` : `e:${id}`),
  root: rootEl,
  // Блоки редактора по умолчанию свёрнуты в одну строку: длинная тетрадь умещается на экране
  compactByDefault: () => true,
  code: (sectionId) => numbers.value.get(sectionId),
  note: (s) => (s.blockIds.length ? String(s.blockIds.length) : ''),
})
const sectionById = computed(() => new Map(sections.value.map((s) => [s.id, s])))
const byId = computed(() => new Map(blocks.value.map((b) => [b.id, b])))
function titleOf(blockId: string) { const b = byId.value.get(blockId); return b ? blockTitle(b) : 'Блок' }
/** Поиск в оглавлении редактора: по текущим правкам, вместе с номерами */
const searchDocs = new WeakMap<CopyBlock, SearchDoc>()
const searchIndex = computed(() => blocks.value.map(block => {
  const raw = toRaw(block)
  const code = numbers.value.get(block.id)
  let entry = searchDocs.get(raw)
  if (!entry) entry = fromBlock(raw, code)
  else if (entry.code !== code) entry = { ...entry, code }
  searchDocs.set(raw, entry)
  return entry
}))
const maxLevels = computed(() => {
  const levels = new Map<string, number>()
  let previous = 0
  for (const block of blocks.value) {
    if (block.type !== 'section') continue
    levels.set(block.id, block.own ? 3 : Math.min(3, previous + 1))
    if (!block.own) previous = sectionLevel(block)
  }
  return levels
})
// Мастер-раздел не может быть глубже предыдущего более чем на уровень
watch(() => blocks.value.map((b) => (b.own ? '' : sectionLevel(b))).join(), () => {
  let level = 0
  blocks.value.forEach((b, i) => {
    if (b.type !== 'section' || b.own) return
    const next = Math.min(level + 1, sectionLevel(b))
    if (sectionLevel(b) !== next) blocks.value[i] = { ...b, content: { level: next } }
    level = next
  })
})

const selected = reactive(new Set<string>())
function applyMove(source:string,drop:BlockDrop){const next=moveBlock(blocks.value,source,drop);if(!next)return false;blocks.value=next;announcement.value=`Блок «${titleOf(source)}» перемещён. ${dropLabel(drop,titleOf)}`;return true}
// ---------- дублирование в другую тетрадь ----------
// Блоки дописываются в конец выбранной тетради сразу, без «Сохранить»: это правка другой тетради, не этой.
const notebooks = ref<{ id: string; title: string }[]>([])
onMounted(async () => {
  if (copyId) return
  const all = await $fetch<{ id: string; title: string }[]>('/api/workbooks').catch(() => [])
  notebooks.value = all.filter((w) => w.id !== id).map((w) => ({ id: w.id, title: w.title }))
})
async function duplicateTo(target: string, ids: string[]) {
  const wanted = new Set(ids)
  const list = blocks.value.filter(block => wanted.has(block.id))
  if (!list.length) return false
  const r = await attempt(() => $fetch<{ title: string; added: number }>(`/api/workbooks/${target}/blocks`, { method: 'POST', body: { blocks: list } }))
  if (r) notify(`Скопировано в тетрадь «${r.title}»: ${count(r.added, WORDS.block)}`)
  return !!r
}
async function duplicateSelectedTo(target: string) {
  const ids = [...selected]
  if (await duplicateTo(target, ids)) {
    for (const id of ids) selected.delete(id)
  }
}
/** Блок вместе с содержимым, если это раздел */
function withChildren(b: CopyBlock) { return b.type === 'section' ? [b.id, ...(sectionById.value.get(b.id)?.blockIds ?? [])] : [b.id] }

function duplicateSelected() {
  for (const id of selected) {
    const i = blocks.value.findIndex((b) => b.id === id)
    if (i >= 0) duplicate(i)
  }
  selected.clear()
}
async function removeSelected() {
  if (!(await confirm({ title: `Удалить выбранные блоки (${selected.size})?`, confirmLabel: 'Удалить', danger: true }))) return
  blocks.value = blocks.value.filter((b) => !selected.has(b.id))
  selected.clear()
}

async function add(type: BlockType) {
  const target = insertion.value
  insertion.value = null
  if (!target) return
  const index = target.before === null ? blocks.value.length : indices.value.get(target.before)
  if (index === undefined) return
  const block=personal(newBlock(type))
  blocks.value.splice(index, 0, block)
  compact.open(block.id)
  await reveal(block.id)
  rootEl.value?.querySelector<HTMLInputElement>(`#block-${CSS.escape(block.id)} input[placeholder]`)?.focus()
}

function duplicate(i: number) {
  blocks.value.splice(i + 1, 0, personal({ ...(JSON.parse(JSON.stringify(blocks.value[i]!)) as CopyBlock), id: crypto.randomUUID() }))
}

function editBlock(block: CopyBlock) {
  const index = indices.value.get(block.id)
  if (index !== undefined) blocks.value[index] = block
}
function duplicateById(id: string) {
  const index = indices.value.get(id)
  if (index !== undefined) duplicate(index)
}

async function remove(id: string) {
  const block = byId.value.get(id)
  if (!block) return
  const text = block.own?.kind === 'old' ? 'Прежняя версия будет удалена вместе с ответами ученика.'
    : copyId && withData.value.has(block.id) ? 'В блок уже внесены данные ученика: после сохранения он останется в тетради прежней версией «С».' : undefined
  if (await confirm({ title: `Удалить блок «${blockTitle(block)}»?`, text, confirmLabel: 'Удалить', danger: true })) {
    selected.delete(block.id)
    blocks.value = blocks.value.filter((b) => b.id !== block.id)
  }
}

// Перенос блоков: мышью/пальцем (SortableJS), тапом по grip с выбором места и стрелками с клавиатуры.
// Все способы применяют одну операцию над деревом — moveBlock (раздел переносится вместе с содержимым).
const dragSource=ref<string>(),dragDrop=ref<BlockDrop>(),announcement=ref('')
const tapSource=ref<string>()
let suppressGripUntil=0
const visibleEntries=computed(()=>blocks.value.map((block,index)=>({block,index})).filter(({block})=>!folded(block.id)))
const gaps=computed(()=>[...visibleEntries.value.map(e=>e.index),blocks.value.length])
function gapDrop(index:number):BlockDrop{return {id:blocks.value[index]?.id||null,placement:blocks.value[index]?'before':'inside'}}
const dropKey=(drop:BlockDrop)=>`${drop.id??''}|${drop.placement}`
/** Места, куда можно перенести выбранный тапом блок: считаются один раз на выбор, а не для каждой щели при каждой отрисовке */
const tapDrops=computed(()=>{
  const source=tapSource.value
  if(!source)return new Set<string>()
  const drops:BlockDrop[]=[...gaps.value.map(gapDrop),...visibleEntries.value.filter(e=>e.block.type==='section').map(e=>({id:e.block.id,placement:'inside' as const}))]
  return new Set(drops.filter(d=>moveBlock(blocks.value,source,d)).map(dropKey))
})
function validDrop(drop:BlockDrop){return tapDrops.value.has(dropKey(drop))}
function tapGrip(source:string){if(dragSource.value||Date.now()<suppressGripUntil)return;insertion.value=null;keyPosition=-1;dragDrop.value=undefined;tapSource.value=tapSource.value===source?undefined:source;announcement.value=tapSource.value?'Выберите место переноса: кнопкой «Переместить сюда» или стрелками и Enter. Escape — отмена.':'Перенос отменён'}
async function finishMove(source:string){await reveal(source,false);await nextTick();jumpToBlock(rootEl.value,source);rootEl.value?.querySelector<HTMLElement>(`[data-block-grip="${CSS.escape(source)}"]`)?.focus({preventScroll:true})}
async function commitTap(drop:BlockDrop){const source=tapSource.value;if(!source)return;if(applyMove(source,drop)){tapSource.value=undefined;dragDrop.value=undefined;await finishMove(source)}}
let touchedRow: HTMLElement | null = null
function touchInsertionRow(event: PointerEvent) {
  const target = event.target as Element
  if (target.closest('[data-block-picker], [data-insert-gap]')) return
  touchedRow?.removeAttribute('data-touched')
  touchedRow = event.pointerType === 'touch' && rootEl.value?.contains(target) ? target.closest('[data-editor-block]') : null
  touchedRow?.setAttribute('data-touched', '')
}
function dismissEditor(event:PointerEvent){touchInsertionRow(event);if((event.target as Element).closest("[data-block-picker]"))return;if(!rootEl.value?.contains(event.target as Node)){tapSource.value=undefined;dragDrop.value=undefined;insertion.value=null}else if(!(event.target as Element).closest('[data-insert-gap]'))insertion.value=null}
function escapeEditor(event:KeyboardEvent){
  if(event.key!=='Escape')return
  if(dragSource.value){dragCancelled=true;return}
  if(!tapSource.value)return
  const source=tapSource.value;tapSource.value=undefined;dragDrop.value=undefined;announcement.value='Перенос отменён'
  rootEl.value?.querySelector<HTMLElement>(`[data-block-grip="${CSS.escape(source)}"]`)?.focus()
}
onMounted(()=>{document.addEventListener('pointerdown',dismissEditor);document.addEventListener('keydown',escapeEditor,true)})
onBeforeUnmount(()=>{document.removeEventListener('pointerdown',dismissEditor);document.removeEventListener('keydown',escapeEditor,true)})
const draggedIds=computed(()=>new Set(dragSource.value?blockRange(blocks.value,dragSource.value).map(b=>b.id):[]))
function choices(source:string){const drops:BlockDrop[]=[];for(const b of blocks.value){if(folded(b.id))continue;for(const placement of ['before',...(b.type==='section'?['inside']:[]),'after'] as BlockDrop['placement'][]){const drop={id:b.id,placement};if(moveBlock(blocks.value,source,drop))drops.push(drop)}}drops.push({id:null,placement:'inside'});return drops}

// Клавиатура: grip выбран (Enter/пробел) → стрелки перебирают места → Enter применяет
let keyPosition=-1
function gripKey(event:KeyboardEvent,source:string){
  if(tapSource.value!==source)return
  if(event.key.startsWith('Arrow')){
    event.preventDefault()
    const all=choices(source)
    if(keyPosition<0){const index=blocks.value.findIndex(b=>b.id===source);keyPosition=all.findLastIndex(d=>d.id!==null&&blocks.value.findIndex(b=>b.id===d.id)<index)}
    keyPosition=Math.max(0,Math.min(all.length-1,keyPosition+(['ArrowUp','ArrowLeft'].includes(event.key)?-1:1)))
    dragDrop.value=all[keyPosition];announcement.value=dropLabel(dragDrop.value!,titleOf)
    const element=dragDrop.value?.id?rootEl.value?.querySelector<HTMLElement>(`[data-editor-block="${CSS.escape(dragDrop.value.id)}"]`):undefined
    const surface=rootEl.value?.closest<HTMLElement>('[data-scroll-surface]');if(element&&surface){const r=element.getBoundingClientRect(),v=surface.getBoundingClientRect();if(r.top<v.top||r.top>v.bottom-60)surface.scrollBy({top:r.top-v.top-70,behavior:'instant'})}
  }else if(event.key==='Enter'&&dragDrop.value){event.preventDefault();void commitTap(dragDrop.value)}
}

// Мышь и палец: SortableJS двигает «призрак» блока, итоговое место переводится в BlockDrop.
// Содержимое переносимого раздела на время переноса скрыто — визуально едет один заголовок.
const blockList=ref<HTMLElement>()
let dragCancelled=false
const isBlock=(el:Element|null|undefined):el is HTMLElement=>!!el&&(el as HTMLElement).dataset?.editorBlock!==undefined
function nextBlock(el:Element|null){let n=el?.nextElementSibling??null;while(n&&(!isBlock(n)||draggedIds.value.has(n.dataset.editorBlock!)||n.classList.contains('editor-drag-fallback')))n=n.nextElementSibling;return n as HTMLElement|null}
function dropBefore(el:HTMLElement|null):BlockDrop{return el?{id:el.dataset.editorBlock!,placement:'before'}:{id:null,placement:'inside'}}
const valid=(drop:BlockDrop)=>!!dragSource.value&&!!moveBlock(blocks.value,dragSource.value,drop)
// «В конец раздела»: курсор над серединой карточки раздела (25–75 % высоты). Sortable вызывает onMove только
// на границах перестановки, поэтому положение курсора над разделом отслеживается отдельно.
function trackInside(event:PointerEvent){
  if(!dragSource.value)return
  const section=[...(blockList.value?.querySelectorAll<HTMLElement>('[data-editor-block]')||[])].find(el=>{
    if(draggedIds.value.has(el.dataset.editorBlock!))return false
    const r=el.getBoundingClientRect()
    return event.clientX>=r.left&&event.clientX<=r.right&&event.clientY>r.top+r.height*.25&&event.clientY<r.bottom-r.height*.25
  })
  const block=section?byId.value.get(section.dataset.editorBlock!):undefined
  const drop:BlockDrop|undefined=block?.type==='section'?{id:block.id,placement:'inside'}:undefined
  dragDrop.value=drop&&valid(drop)?drop:undefined
}
useSortable(blockList,{
  draggable:'[data-editor-block]',
  handle:'[data-block-grip]',
  fallbackClass:'editor-drag-fallback',
  onStart(evt:SortableEvent){
    tapSource.value=undefined;insertion.value=null;dragCancelled=false;suppressGripUntil=Date.now()+500
    dragSource.value=evt.item.dataset.editorBlock;dragDrop.value=undefined
    announcement.value=`Перенос блока «${titleOf(dragSource.value!)}»`
    document.addEventListener('pointermove',trackInside)
  },
  onMove(evt:MoveEvent){
    const related=evt.related
    if(!isBlock(related)||draggedIds.value.has(related.dataset.editorBlock!))return false
    // над серединой раздела призрак не двигается: там бросок «в конец раздела»
    if(dragDrop.value?.placement==='inside'&&dragDrop.value.id===related.dataset.editorBlock)return false
    const drop=evt.willInsertAfter?dropBefore(nextBlock(related)):{id:related.dataset.editorBlock!,placement:'before' as const}
    return valid(drop)
  },
  onEnd(evt:SortableEvent){
    document.removeEventListener('pointermove',trackInside)
    const source=dragSource.value;dragSource.value=undefined
    if(!source)return
    const inside=dragDrop.value?.placement==='inside'?dragDrop.value:undefined
    dragDrop.value=undefined;suppressGripUntil=Date.now()+350
    const moved=evt.oldIndex!==evt.newIndex
    const drop=inside??(moved?dropBefore(nextBlock(evt.item)):undefined)
    if(dragCancelled||!drop){announcement.value='Перенос отменён';return}
    // DOM вернёт useSortable сразу после onEnd; Vue перерисует список уже по новому порядку
    if(applyMove(source,drop))void finishMove(source)
  },
})
function cancelDrag(){tapSource.value=undefined;if(dragSource.value)dragCancelled=true}
onMounted(()=>window.addEventListener('blur',cancelDrag));onBeforeUnmount(()=>{window.removeEventListener('blur',cancelDrag);document.removeEventListener('pointermove',trackInside)})

const confirmDelete = ref(false), deleting = ref(false)
async function deleteWorkbook() {
  deleting.value = true
  const ok = await attempt(async () => { await $fetch(`/api/workbooks/${id}` as string, { method: 'DELETE' }); return true })
  deleting.value = false
  if (!ok) return
  editor.discard()
  await navigateTo('/')
}
</script>

<template>
  <div v-if="missing" class="py-20 text-center text-body-large text-on-surface-variant">Тетрадь не найдена</div>
  <div v-else ref="rootEl" class="@container">
    <Teleport v-if="!copyId" to="#zone-title" defer><input v-model="title" :readonly="saving" class="-ml-1.5 h-7 w-[calc(100%+0.375rem)] min-w-0 truncate rounded-xs border border-transparent bg-transparent px-1.5 text-title-medium font-medium text-on-surface outline-none hover:border-outline-variant focus:border-primary" aria-label="Название тетради" /></Teleport>
    <Teleport to="#editor-tools" defer>
      <span class="mr-auto min-w-0 truncate pl-2 text-label-medium" :class="dirty ? 'text-on-surface' : 'text-on-surface-variant'" role="status">{{ saving ? 'Сохранение…' : dirty ? 'Есть несохранённые изменения' : 'Сохранено' }}</span>
      <CompactToggle class="icon-btn" :all="compact.all.value" @click="compact.setAll(!compact.all.value)" />
      <button class="btn-filled btn-sm" :disabled="!dirty || saving" :title="copyId ? 'Сохранить тетрадь ученика (Ctrl+S)' : 'Сохранить: изменения сразу получат все ученики (Ctrl+S)'" @click="save"><UiSpinner v-if="saving" size="sm" class="[--md-primary:currentColor]" />Сохранить</button>
      <template v-if="!copyId"><span class="mx-1 inline-block h-5 w-px shrink-0 bg-outline-variant" aria-hidden="true" /><a class="icon-btn" :class="{ 'pointer-events-none opacity-38': dirty }" :href="`/api/workbooks/${id}/export`" download :aria-disabled="dirty" :tabindex="dirty ? -1 : undefined" :title="dirty ? 'Сохраните изменения, чтобы скачать тетрадь' : 'Скачать тетрадь файлом'" aria-label="Скачать тетрадь файлом"><MaterialIcon name="download" /></a><button type="button" class="icon-btn !text-error" title="Удалить тетрадь" aria-label="Удалить тетрадь" @click="confirmDelete = true"><MaterialIcon name="delete" /></button></template>
    </Teleport>
    <DeleteWorkbookDialog v-if="confirmDelete" :title="title || workbook?.title || ''" :students="workbook?.copies.length ?? 0" :busy="deleting" @cancel="confirmDelete = false" @confirm="deleteWorkbook" />

    <TocLayout :items="navItems" :active="active" :search="searchIndex" :min-content="720" @go="openFound" @open="openFound">
    <div class="mx-auto max-w-5xl py-3" :style="{ zoom: (scale ?? 100) / 100 }" :inert="saving">
    <div>
    <!-- блоки -->
    <BlockSelectionTools v-if="!copyId" :selected="selected" :workbook-id="id" :notebooks="notebooks"
      @duplicate="duplicateSelected" @duplicate-to="duplicateSelectedTo" @remove="removeSelected" />
    <p id="block-drag-instructions" class="sr-only">За ручку можно перетащить блок или нажать её и выбрать место переноса. С клавиатуры: Enter или пробел — захват, стрелки — место, Enter — подтверждение, Escape — отмена.</p><p class="sr-only" aria-live="polite" aria-atomic="true">{{announcement}}</p>
    <div ref="blockList" class="learning-layout editor-blocks">
      <template v-for="{block:b,index:i} in visibleEntries" :key="b.id">
      <RemovedBlock v-for="r in removedAt.get(i)" :key="r.id" :block="r" @restore="restore(r,i)" />
      <BlockInsertion :index="i" :open="insertion?.before===b.id" :moving="!!tapSource" :disabled="!!dragSource||!!tapSource&&!validDrop(gapDrop(i))" @open="openPicker(b.id,$event)" @move="commitTap(gapDrop(i))"/>
      <WorkbookEditorRow :block="b" :workbook-id="copyId ? undefined : id" :selected="selected" :notebooks="notebooks"
        :code="numbers.get(b.id)" :change="change(b)" :max-section-level="maxLevels.get(b.id)"
        :children="sectionById.get(b.id)?.blockIds" :collapsed="b.type==='section' && isCollapsed(b.id)"
        :compact="b.type!=='section' && compact.isCompact(b.id)" :source="tapSource===b.id" :dragged="dragSource===b.id"
        :hidden-child="draggedIds.has(b.id) && b.id!==dragSource" :inside="b.type==='section' && validDrop({id:b.id,placement:'inside'})"
        :line="dragDrop?.id===b.id && (tapSource || dragDrop.placement==='inside') ? dragDrop.placement : undefined"
        @edit="editBlock" @toggle="toggle(b.id)" @compact="compact.toggle(b.id)" @duplicate="duplicateById(b.id)"
        @duplicate-to="target=>duplicateTo(target,withChildren(b))" @remove="remove(b.id)"
        @grip="tapGrip(b.id)" @grip-key="gripKey($event,b.id)" @move-inside="commitTap({id:b.id,placement:'inside'})" />
      </template>
      <RemovedBlock v-for="r in removedAt.get(blocks.length)" :key="r.id" :block="r" @restore="restore(r,blocks.length)" />
      <BlockInsertion :index="blocks.length" :open="insertion?.before===null" :moving="!!tapSource" :disabled="!!dragSource||!!tapSource&&!validDrop(gapDrop(blocks.length))" :empty="!blocks.length" @open="openPicker(null,$event)" @move="commitTap(gapDrop(blocks.length))"/>
    </div>
    <BlockTypePicker v-if="insertion" :key="insertion.before ?? 'end'" :anchor="insertion.anchor" @cancel="insertion=null" @add="add" />

    </div>
    </div>
    </TocLayout>

  </div>
</template>
