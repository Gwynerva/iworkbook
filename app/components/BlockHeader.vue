<script setup lang="ts">
// Шапка карточки блока в редакторе (BlockEditor) и в редакторе копии (LockedBlock): ручка, сворачивание раздела,
// «номер · тип» и число блоков свёрнутого раздела. Заголовок, выбор, сворачивание блока и действия — в слотах.
import { count, WORDS } from '#shared/plural'
import { BLOCK_LABELS, type BlockType } from '#shared/types'

defineProps<{ type: BlockType; code?: string; collapsed?: boolean; sectionSize?: number; muted?: boolean }>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 pr-2">
    <slot name="grip" />
    <button
      v-if="type === 'section'" type="button" class="icon-btn !text-primary transition-transform" :class="{ '-rotate-90': collapsed }"
      :title="collapsed ? 'Развернуть раздел' : 'Свернуть раздел'" :aria-label="collapsed ? 'Развернуть раздел' : 'Свернуть раздел'" @click="emit('toggle')"
    ><MaterialIcon name="expand" class="!size-5" /></button>
    <slot v-else name="compact" />
    <div class="inline-flex min-w-0 max-w-full shrink-0 items-center gap-2">
      <slot name="selection" />
      <span class="truncate rounded-sm px-2 py-0.5 text-label-medium font-medium" :class="muted ? 'bg-surface-container-highest text-on-surface-variant' : 'bg-secondary-container text-on-secondary-container'">{{ code ? code + ' · ' : '' }}{{ BLOCK_LABELS[type] }}</span>
    </div>
    <slot name="title" />
    <span v-if="type === 'section' && collapsed" class="text-body-small text-on-surface-variant">{{ count(sectionSize ?? 0, WORDS.block) }}</span>
    <slot />
  </div>
</template>
