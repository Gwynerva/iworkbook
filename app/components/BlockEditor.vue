<script setup lang="ts">
import { sectionLevel } from '#shared/blocks/registry'
import type { Block } from '#shared/types'
import { blockUi } from '~/blocks/registry'

const block = defineModel<Block>({ required: true })
defineProps<{ workbookId?: string; exportIds?: string[]; collapsed?: boolean; maxSectionLevel?: number; sectionCode?: string
  sectionSize?: number
  /** Блок свёрнут в одну строку (у раздела своё сворачивание — collapsed) */
  compact?: boolean
  /** Другие тетради, в которые блок можно продублировать */
  notebooks?: { id: string; title: string }[] }>()
const emit = defineEmits<{ duplicate: []; duplicateTo: [workbookId: string]; remove: []; toggle: []; compact: []; activate: [] }>()
/** Предпросмотр: вместо полей редактора блок показан так, как его видит ученик */
const preview = ref(false)
let headerPress:{x:number;y:number}|undefined
function headerDown(e:PointerEvent){headerPress=!(e.target as Element).closest('button,input,select,textarea,summary,a,label')?{x:e.clientX,y:e.clientY}:undefined}
function headerMove(e:PointerEvent){if(headerPress&&Math.hypot(e.clientX-headerPress.x,e.clientY-headerPress.y)>5)headerPress=undefined}
function headerUp(e:PointerEvent){if(headerPress&&Math.hypot(e.clientX-headerPress.x,e.clientY-headerPress.y)<=5)emit('activate');headerPress=undefined}

const editor = computed(() => blockUi(block.value.type).editor)
</script>

<template>
  <!-- Карточка блока: grip прижат к левому краю, содержимое — с отступом 16px -->
  <article class="rounded-md border border-outline-variant shadow-elev-1" :class="block.type === 'section' ? 'bg-surface-container' : 'bg-surface-container-lowest'">
    <BlockHeader data-block-header :type="block.type" :code="sectionCode" :collapsed="collapsed" :section-size="sectionSize" class="pl-0" :class="{ 'mb-1': block.type !== 'section' && !compact }" @toggle="emit('toggle')" @pointerdown="headerDown" @pointermove="headerMove" @pointerup="headerUp" @pointercancel="headerPress=undefined">
      <template #grip><slot name="grip"/></template>
      <template #compact>
        <button
          type="button"
          class="icon-btn transition-transform"
          :class="{ '-rotate-90': compact }"
          :title="compact ? 'Развернуть блок' : 'Свернуть блок'"
          :aria-label="compact ? 'Развернуть блок' : 'Свернуть блок'"
          :aria-expanded="!compact"
          @click="emit('compact')"
        >
          <MaterialIcon name="expand" class="!size-5" />
        </button>
      </template>
      <template #selection><slot name="selection"/></template>
      <template #title>
        <input
          :value="block.title"
          class="h-10 min-w-0 flex-1 basis-40 rounded-xs border border-transparent bg-transparent px-2 text-on-surface outline-none hover:border-outline-variant focus:border-primary"
          :class="block.type === 'section' ? 'text-title-large' : 'text-title-medium font-medium'"
          :placeholder="block.type === 'section' ? 'Название раздела' : 'Заголовок блока'"
          @input="block = { ...block, title: ($event.target as HTMLInputElement).value }"
        />
      </template>
      <UiSelect
        v-if="block.type === 'section'" class="!w-36 shrink-0" label="Уровень раздела" :model-value="sectionLevel(block)"
        :options="[{ value: 1, label: 'Раздел' }, { value: 2, label: 'Подраздел', disabled: (maxSectionLevel || 1) < 2 }, { value: 3, label: 'Пункт', disabled: (maxSectionLevel || 1) < 3 }]"
        @update:model-value="block = { ...block, content: { level: Number($event) } }"
      />
      <div class="ml-auto flex items-center text-on-surface-variant" aria-label="Действия с блоком">
        <div class="flex items-center">
          <button v-if="block.type !== 'section' && editor" type="button" class="icon-btn" :class="{ 'bg-secondary-container !text-on-secondary-container': preview }" :aria-pressed="preview" :title="preview ? 'Вернуться к редактированию' : 'Посмотреть глазами ученика'" :aria-label="preview ? 'Вернуться к редактированию' : 'Посмотреть глазами ученика'" @click="preview = !preview; if (compact) emit('compact')"><MaterialIcon name="visibility" /></button>
          <UiMenu v-if="notebooks?.length" label="Дублировать блок">
            <template #trigger><button type="button" class="icon-btn" title="Дублировать" aria-label="Дублировать блок"><MaterialIcon name="duplicate" /></button></template>
            <UiMenuItem icon="duplicate" @select="emit('duplicate')">В эту тетрадь</UiMenuItem>
            <p class="px-4 pt-2 pb-1 text-label-medium text-on-surface-variant">В другую тетрадь</p>
            <UiMenuItem v-for="n in notebooks" :key="n.id" icon="book" @select="emit('duplicateTo', n.id)">{{ n.title }}</UiMenuItem>
          </UiMenu>
          <button v-else type="button" class="icon-btn" title="Дублировать" @click="emit('duplicate')" aria-label="Дублировать блок"><MaterialIcon name="duplicate" /></button>
          <ExportMenu v-if="workbookId" :workbook-id="workbookId" :block-ids="exportIds ?? [block.id]" compact />
        </div>
        <button type="button" class="icon-btn hover:!text-error" title="Удалить" @click="emit('remove')" aria-label="Удалить блок"><MaterialIcon name="delete" /></button>
      </div>
    </BlockHeader>

    <template v-if="editor && !compact">
      <BlockPreview v-if="preview" class="mx-4 mb-4" :block="block" :code="sectionCode" />
      <component :is="editor" v-else class="mx-4 mb-4" :type="block.type" :model-value="block.content" @update:model-value="block = { ...block, content: $event }" />
    </template>
  </article>
</template>
