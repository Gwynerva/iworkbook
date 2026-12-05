<script setup lang="ts">
import type {Participant} from '#shared/types'
const props=defineProps<{copyId:string;name:string;participant?:Participant;visible:boolean;scale:number;expanded?:boolean;presenceKnown?:boolean}>()
// edit — окно ученика (имя, ссылка); раскладка без мыши — в меню ручки переноса (StudyRoomGrid)
const emit = defineEmits<{close:[];expand:[];activate:[];edit:[]; screen:[label:string]}>()
const surface=ref<HTMLElement>(),pupil=ref<InstanceType<typeof import('./CopyView.vue').default>>()
const tab=ref<'workbook'|'homework'>('workbook')
const marker=ref<string|null>(null)
// Перенос панели за имя ученика (рядом с ручкой) — тот же, что за саму ручку
const panelDrag=inject<{start:(e:PointerEvent,id:string,from?:HTMLElement)=>void;enabled:Ref<boolean>}|undefined>('studyPanelDrag',undefined)
function nameDown(e:PointerEvent){if(panelDrag?.enabled.value)panelDrag.start(e,props.copyId,e.currentTarget as HTMLElement)}
// Оглавление этой тетради (кнопка и выдвижная панель TocLayout) живёт в границах панели
const panel=ref<HTMLElement>();provide('tocHost',panel)
const room=inject<import('~/composables/useRoom').RoomClient>('workbookRoom')!
const target=computed(()=>room.connected.value&&props.participant?.active&&!props.participant.last?props.participant.viewport:undefined)
const observation=useStudentObservation({surface,target:()=>target.value?.primary,ready:()=>!!pupil.value?.ready&&props.visible,apply:(p,current)=>pupil.value?.jumpSnapshot({primary:p,blocks:target.value?.blocks ?? []},current)||Promise.resolve(false)})
const {observing,waiting}=observation
// Экран статистики ученика — кольцо прогресса в шапке
const progress=computed(()=>pupil.value?.progress??0),stats=computed(()=>!!pupil.value?.overview)
watch(() => stats.value ? 'Статистика ученика' : tab.value === 'homework' ? 'ДЗ ученика' : 'Занятие',
  label => emit('screen', label), { immediate: true })
function toggleStats(){observation.stop();if(pupil.value)pupil.value.overview=!pupil.value.overview}
watch(()=>props.scale,()=>{if(observing.value){observation.stop();observation.start()}})
</script>
<template><section ref="panel" class="study-panel relative flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-md border student-border page-surface" :aria-label="`Тетрадь: ${name}`" @pointerdown.capture="$emit('activate')" @focusin="$emit('activate')">
  <header class="shrink-0 border-b border-outline-variant bg-surface-container-low px-2 py-1">
    <div class="flex min-w-0 items-center gap-1"><div class="min-w-0 flex-1"><strong class="student-name block w-fit max-w-full truncate rounded-xs pl-4 text-title-small font-medium select-none" :class="{'cursor-grab touch-none active:cursor-grabbing':panelDrag?.enabled.value}" :title="name" @pointerdown="nameDown">{{name}}</strong></div><button class="icon-btn size-10" :aria-pressed="stats" :class="{'bg-secondary-container !text-on-secondary-container [--ring-track:var(--md-surface)]':stats}" :title="`${stats?'Вернуться к заданиям':'Статистика'}: выполнено ${progress}%`" @click="toggleStats"><UiProgressRing :value="progress" :size="32" :stroke="2.5"><MaterialIcon name="stats" class="!size-4" /></UiProgressRing></button><button class="tool-button" :title="`Ученик ${name}: имя и ссылка`" :aria-label="`Изменить данные ученика: ${name}`" @click="$emit('edit')"><MaterialIcon name="edit" /></button><button class="tool-button" :aria-label="expanded?'Восстановить панель':'Развернуть панель'" :title="expanded?'Восстановить панель':'Развернуть панель'" @click="$emit('expand')"><MaterialIcon :name="expanded?'restore':'fullscreen'" /></button><button class="tool-button" aria-label="Закрыть панель" title="Закрыть панель" @click="$emit('close')"><MaterialIcon name="close" /></button></div>
    <div class="flex items-center gap-1">
      <CompactToggle class="tool-button" :all="!!pupil?.compactAll" :disabled="!pupil || pupil.compactDisabled" @click="pupil?.setCompact(!pupil.compactAll)" />
      <WorkbookTabs :id-prefix="pupil?.tabsId" v-model="tab" :pending="pupil?.homeworkPending" @update:model-value="observation.stop()"/>
      <div class="ml-auto flex min-w-0 items-center gap-1">
        <span class="hidden min-w-0 truncate text-label-medium font-bold xl:inline" :class="!observing&&participant?.active?'text-success':'text-on-surface-variant'">{{observing?(waiting?'Ожидаем ученика':'Наблюдение'):participant?.active?'В тетради':participant?'Вкладка неактивна':presenceKnown===false?'':'Не в сети'}}</span>
        <button class="tool-button" :aria-pressed="observing" :aria-label="observing?'Остановить наблюдение':'Наблюдать за учеником'" :title="observing?'Остановить наблюдение':'Наблюдать за учеником'" @click="observation.toggle()"><MaterialIcon name="visibility" /></button>
        <UiPopover align="end" label="Маркеры" content-class="!px-3 !py-2"><template #trigger><button class="tool-button" :class="{on:!!marker}" title="Маркеры" aria-label="Маркеры"><MaterialIcon name="palette" /></button></template><MarkerTools v-model="marker" /></UiPopover>
      </div>
    </div>
  </header>
  <main ref="surface" tabindex="0" class="min-h-0 min-w-0 flex-1 overflow-y-auto outline-none" data-scroll-surface><Suspense><CopyView ref="pupil" v-model:tab="tab" :copy-id="copyId" embedded :scale="scale" :highlighter-tool="marker" :view-visible="visible" @navigate="observation.stop()" /><template #fallback><div class="grid h-full min-h-40 place-items-center"><UiSpinner /></div></template></Suspense></main>
</section></template>
