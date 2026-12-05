<script setup lang="ts">
// Блок в редакторе копии ученика, который здесь нельзя править: блок мастер-тетради
// или прежняя версия «С». Показывается для ориентира; содержимое раскрывается по щелчку.
import { blockTitle } from '#shared/blocks/registry'
import type { CopyBlock } from '#shared/types'
import { blockUi } from '~/blocks/registry'

const props = defineProps<{ block: CopyBlock; code?: string; collapsed?: boolean; sectionSize?: number }>()
const emit = defineEmits<{ toggle: []; duplicate: []; remove: [] }>()
const old = computed(() => props.block.own?.kind === 'old')
const shown = ref(false)
const preview = computed(() => blockUi(props.block.type).print)
</script>

<template>
  <article class="rounded-md border border-dashed border-outline-variant shadow-elev-1" :class="block.type === 'section' ? 'bg-surface-container' : 'bg-surface-container-low'">
    <BlockHeader :type="block.type" :code="code" :collapsed="collapsed" :section-size="sectionSize" muted :class="$slots.grip ? 'pl-0' : 'pl-4'" @toggle="emit('toggle')">
      <template #grip><slot name="grip" /></template>
      <template #title><span class="min-w-0 flex-1 basis-40 truncate px-2 text-on-surface" :class="block.type === 'section' ? 'text-title-large' : 'text-title-medium font-medium'">{{ blockTitle(block) }}</span></template>
      <span class="tag" :class="old ? 'bg-warning-container text-on-warning-container' : 'bg-surface-container-highest text-on-surface-variant'" :title="old ? 'Прежняя версия блока с данными ученика. Её можно только удалить' : 'Блок мастер-тетради: правится в редакторе тетради'">{{ old ? 'Прежняя версия' : 'Мастер' }}</span>
      <div v-if="preview" class="flex items-center text-on-surface-variant">
        <button type="button" class="icon-btn" :title="shown ? 'Скрыть содержимое' : 'Показать содержимое'" :aria-label="shown ? 'Скрыть содержимое' : 'Показать содержимое'" :aria-expanded="shown" @click="shown = !shown"><MaterialIcon :name="shown ? 'visibility_off' : 'visibility'" /></button>
        <button type="button" class="icon-btn" title="Создать личную копию блока" aria-label="Создать личную копию блока" @click="emit('duplicate')"><MaterialIcon name="duplicate" /></button>
        <button v-if="old" type="button" class="icon-btn hover:!text-error" title="Удалить" aria-label="Удалить блок" @click="emit('remove')"><MaterialIcon name="delete" /></button>
      </div>
    </BlockHeader>
    <div v-if="shown && preview" class="px-4 pb-4"><component :is="preview" :block="block" answers /></div>
  </article>
</template>
