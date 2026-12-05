<script setup lang="ts">
import {distinctColors} from '#shared/students'
import type {StudentSummary,Block} from '#shared/types'
import {addPanel,gridLayout,panelIds,removePanel,replacePanel,sanitize,type LayoutNode} from '#shared/layout'
const props=defineProps<{id:string;mode:'edit'|'study'}>()
interface Pupil extends StudentSummary {alias:string;linkCode:string;color?:string;homeworkPending:number}
export interface WorkbookData {id:string;title:string;iconUrl:string|null;version:number;blocks:Block[];availableFileIds:string[];copies:Pupil[]}
// Единственная загрузка тетради на странице: редактор получает её отсюда. Обновляется по revision —
// сервер сообщает workbookChanged после сохранения тетради, правки учеников и порядка ленты.
const {data:book,refresh}=await useFetch<WorkbookData>(`/api/workbooks/${props.id}`)
useWorkbookFavicon(() => book.value?.iconUrl)
const {prompt}=useDialogs()
const {attempt,upload}=useApi()
const iconBusy=ref(false),iconInput=ref<HTMLInputElement>()
async function setIcon(e:Event){
  iconBusy.value=true
  await upload(e,{image:true,kind:'icon'},saved=>saveIcon(saved.id))
  iconBusy.value=false
}
async function removeIcon(){await attempt(()=>saveIcon(null))}
async function saveIcon(iconFileId:string|null){await $fetch(`/api/workbooks/${props.id}`,{method:'PUT',body:{iconFileId}});await refresh()}
const route=useRoute()
const {status:auth}=useAuth()
const mode=computed(()=>props.mode)
const room=useRoom({workbook:props.id});provide('workbookRoom',room)
const {participants,participantsKnown,status:roomStatus,lastError,revision}=room
watch(revision,()=>refresh())
/** Редактор открыт на копии ученика: /e/:id?copy=<id копии> */
const copyId=computed(()=>mode.value==='edit'&&typeof route.query.copy==='string'?route.query.copy:undefined)
const copyAlias=computed(()=>book.value?.copies.find(c=>c.id===copyId.value)?.alias)
// Раскладка комнаты — дерево делений (shared/layout.ts); список открытых панелей выводится из него
const scale=useStoredNumber(`scale:workbook:${props.id}`,100),tree=ref<LayoutNode|null>(null),active=ref(''),expanded=ref<string>()
const opened=computed(()=>panelIds(tree.value))

const panelScreens = reactive<Record<string,string>>({})
useHead({ title: () => {
  const title = book.value?.title
  if (mode.value === 'edit') return copyId.value
    ? pageTitle('Редактор копии', copyAlias.value, title)
    : pageTitle('Редактор', title)
  const id = expanded.value || active.value
  const pupil = book.value?.copies.find(copy => copy.id === id && opened.value.includes(id))
  return pageTitle(pupil && panelScreens[id] || 'Занятие', pupil?.alias, title)
} })

const names=computed(()=>Object.fromEntries((book.value?.copies||[]).map(c=>[c.id,c.alias])))
/** Ученики на занятии — в сети или с открытой панелью; им цвета подбираются автоматически и попарно различимыми.
 * Уже выданный цвет держится, пока он не конфликтует с другими, поэтому подключение нового ученика никого не перекрашивает. */
const live=computed(()=>(book.value?.copies||[]).filter(c=>opened.value.includes(c.id)||(participantsKnown.value&&participant(c.id))).map(c=>c.id))
const liveColors=ref<Record<string,string>>({})
watch(()=>[live.value.join(),book.value?.copies.map(c=>c.color).join()],()=>{const stored=Object.fromEntries((book.value?.copies||[]).map(c=>[c.id,c.color]));liveColors.value=distinctColors(live.value,stored,liveColors.value)},{immediate:true})
/** Остальным — их сохранённый цвет (в ленте приглушённо: только на аватаре) */
const colors=computed(()=>Object.fromEntries((book.value?.copies||[]).map(c=>[c.id,liveColors.value[c.id]||c.color])))
// Порядок ленты — общий для тетради (сервер), перестановка видна сразу
const order=ref<string[]>([])
watch(()=>book.value?.copies.map(c=>c.id).join(),()=>{order.value=(book.value?.copies||[]).map(c=>c.id)},{immediate:true})
const students=computed(()=>order.value.map(id=>book.value?.copies.find(c=>c.id===id)).filter((c):c is Pupil=>!!c).map(c=>({...c,...summary(c)})))
const presenceMap=computed(()=>Object.fromEntries(participants.value.filter(p=>p.role==='student').map(p=>[p.id,p.active?'active' as const:'idle' as const])))
async function reorder(ids:string[]){const before=order.value;order.value=ids;if(!(await attempt(async()=>{await $fetch(`/api/workbooks/${props.id}/student-order`,{method:'PUT',body:{ids}});return true})))order.value=before}
async function addStudent(){
  const alias=await prompt({title:'Новый ученик',label:'Имя ученика',maxlength:80,confirmLabel:'Добавить'})
  if(!alias?.trim())return
  const created=await attempt(async()=>{const r=await $fetch<{id:string}>(`/api/workbooks/${props.id}/copies`,{method:'POST',body:{alias}});await refresh();return r})
  if(created)open(created.id)
}
/** Окно ученика: значок редактирования на карточке в ленте и в шапке его панели */
const editing=ref<string>()
const editingStudent=computed(()=>students.value.find(s=>s.id===editing.value))

function aspect(){return Math.max(.5,innerWidth/Math.max(1,innerHeight-200))}
const narrow=ref(false),replacement=ref<string>()
const loaded=ref(false),now=ref(Date.now())
let clock:ReturnType<typeof setInterval>|undefined
onMounted(()=>{
  try{
    const saved=JSON.parse(localStorage.getItem(`room:${props.id}`)||'{}'),known=(id:string)=>!!book.value?.copies.some(c=>c.id===id)
    tree.value=sanitize(saved.tree,known)
    active.value=opened.value.includes(saved.active)?saved.active:opened.value[0]||''
  }catch{}
  const query=matchMedia('(max-width: 767px)');const update=()=>narrow.value=query.matches;update();query.addEventListener('change',update);onScopeDispose(()=>query.removeEventListener('change',update))
  loaded.value=true
  if(typeof route.query.student==='string')open(route.query.student)
  clock=setInterval(()=>now.value=Date.now(),30000)
})
onBeforeUnmount(()=>clearInterval(clock))
watch([tree,active],()=>{if(loaded.value)localStorage.setItem(`room:${props.id}`,JSON.stringify({tree:tree.value,active:active.value}))},{deep:true})
watch(()=>[mode.value,...opened.value],()=>room.subscribe(mode.value==='study'?opened.value:[]),{immediate:true})
watch(()=>route.query.student,id=>{if(loaded.value&&typeof id==='string')open(id)})
watch(()=>book.value?.copies,()=>{for(const id of opened.value)if(!book.value?.copies.some(c=>c.id===id))tree.value=removePanel(tree.value,id);if(!opened.value.includes(active.value))active.value=opened.value[0]||''})
function open(id:string){if(!book.value?.copies.some(c=>c.id===id))return;if(opened.value.includes(id)){active.value=id;if(expanded.value)expanded.value=id;return}if(opened.value.length===6){replacement.value=id;return}// две панели — рядом; с третьей — ровная сетка (3 в ряд, 2×2, 3×2), дальше её можно перестроить переносом
  tree.value=opened.value.length>=2?gridLayout([...opened.value,id],aspect()):addPanel(tree.value,id,aspect());active.value=id;if(expanded.value)expanded.value=id}
function close(id:string){tree.value=removePanel(tree.value,id);if(active.value===id)active.value=opened.value[0]||'';if(expanded.value===id)expanded.value=undefined}
function replace(id:string){if(opened.value.includes(id)&&replacement.value){tree.value=replacePanel(tree.value,id,replacement.value);active.value=replacement.value;replacement.value=undefined;expanded.value=undefined}}
// Несохранённые правки редактора при переходе проверяет сам редактор (useDocEditor)
async function changeMode(value:string){await navigateTo(`/${value==='edit'?'e':'t'}/${props.id}`)}
async function editCopy(id:string){editing.value=undefined;await navigateTo(`/e/${props.id}?copy=${id}`)}
/** Панель ученика сейчас видна на экране: на узком экране и в развёрнутом режиме видна только одна */
function shown(id:string){return expanded.value?expanded.value===id:narrow.value?active.value===id:opened.value.includes(id)}
function participant(id:string){return participants.value.find(p=>p.id===id&&p.role==='student')}
function summary(c:Pupil){return room.summaries.value[c.id]||c}
</script>
<template><div v-if="book" class="flex h-dvh min-w-0 flex-col overflow-hidden">
  <WorkspaceHeader>
    <template #title>
      <BrandTitle :teacher-name="auth?.teacherName" :icon="book.iconUrl">
        <template v-if="mode==='edit'&&!copyId" #icon>
          <UiMenu align="start" label="Иконка тетради" content-class="w-60">
            <template #trigger><button type="button" class="state-layer shrink-0 rounded-md" title="Иконка тетради" aria-label="Иконка тетради"><WorkbookIcon :src="book.iconUrl" size="lg" :busy="iconBusy" /></button></template>
            <UiMenuItem icon="upload" :disabled="iconBusy" @select="iconInput?.click()">{{book.iconUrl?'Заменить иконку':'Загрузить иконку'}}</UiMenuItem>
            <UiMenuItem v-if="book.iconUrl" icon="delete" @select="removeIcon">Убрать иконку</UiMenuItem>
          </UiMenu>
          <input ref="iconInput" type="file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true" @change="setIcon" />
        </template>
        <div id="zone-title" class="min-w-0 truncate" :title="book.title"><span v-if="mode==='study'">{{book.title}}</span><span v-else-if="copyId">{{book.title}} · {{copyAlias||'Ученик'}}</span></div>
      </BrandTitle>
    </template>
    <template #settings>
      <button class="btn-text" :title="mode==='edit'?'Перейти к занятию':'Открыть редактор'" :aria-label="mode==='edit'?'Занятие':'Редактор'" @click="changeMode(mode==='edit'?'study':'edit')"><MaterialIcon :name="mode==='edit'?'school':'edit'" /><span class="hidden sm:inline">{{mode==='edit'?'Занятие':'Редактор'}}</span></button>
      <DisplaySettings v-model:scale="scale"/>
    </template>
    <template v-if="mode==='edit'" #tools><div id="editor-tools" class="flex min-w-0 flex-1 items-center justify-end gap-2" /></template>
  </WorkspaceHeader>
  <p v-if="roomStatus==='reconnecting'" class="shrink-0 bg-warning-container px-4 py-1 text-label-medium text-on-warning-container" role="status">Восстанавливаем подключение…</p><p v-if="lastError" role="alert" class="shrink-0 bg-error-container px-4 py-1 text-body-medium text-on-error-container">{{lastError}}</p>
  <main v-if="mode==='edit'" class="min-h-0 flex-1 overflow-y-auto" data-scroll-surface><Suspense><WorkbookEditor :key="copyId||'master'" :id="id" :copy-id="copyId" :workbook="book" :scale="scale" /><template #fallback><div class="grid h-full min-h-40 place-items-center"><UiSpinner /></div></template></Suspense></main>
  <template v-else>
    <StudyRoomGrid v-if="opened.length" v-model:tree="tree" :names="names" :colors="colors" :aspect="aspect()" :active="active" :expanded="expanded" :narrow="narrow"><template #default="{id:copyId,visible}"><StudyPanel :key="copyId" :copy-id="copyId" :name="book.copies.find(c=>c.id===copyId)?.alias||'Ученик'" :participant="participant(copyId)" :presence-known="participantsKnown" :visible="visible" :scale="scale" :expanded="expanded===copyId" @screen="panelScreens[copyId]=$event" @activate="active=copyId" @close="close(copyId)" @expand="expanded=expanded===copyId?undefined:copyId" @edit="editing=copyId" /></template></StudyRoomGrid>
    <div v-else class="grid min-h-0 flex-1 place-items-center p-6 text-center"><div class="max-w-sm"><span class="mx-auto grid size-16 place-items-center rounded-full bg-secondary-container text-on-secondary-container"><MaterialIcon name="school" class="!size-8"/></span><h1 class="mt-4 text-headline-small text-on-surface">Комната занятия</h1><p class="mt-2 text-body-medium text-on-surface-variant">{{book.copies.length?'Выберите учеников в нижней ленте. Откройте до шести тетрадей.':'Добавьте учеников, чтобы начать совместную работу.'}}</p><button v-if="!book.copies.length" class="btn-tonal mt-6" @click="addStudent"><MaterialIcon name="add" />Добавить ученика</button></div></div>
    <RoomStudents :students="students" :colors="colors" :presence="presenceMap" :known="participantsKnown" :shown="shown" :opened="opened" :now="now" @open="open" @edit="id=>editing=id" @add="addStudent" @reorder="reorder" />
  </template>
  <StudentDialog v-if="editingStudent" :student="editingStudent" :color="colors[editingStudent.id]" :presence="participantsKnown?presenceMap[editingStudent.id]:null" @close="editing=undefined" @edit="editCopy(editingStudent.id)" />
  <UiDialog v-if="replacement" size="sm" title="Уже открыто шесть панелей" subtitle="Выберите панель, вместо которой открыть новую." @close="replacement=undefined">
    <ul class="-mx-2"><li v-for="id in opened" :key="id"><button class="list-row rounded-md text-body-large text-on-surface" @click="replace(id)">{{book.copies.find(c=>c.id===id)?.alias}}</button></li></ul>
    <template #actions><button class="btn-text" @click="replacement=undefined">Отмена</button></template>
  </UiDialog>
</div></template>
