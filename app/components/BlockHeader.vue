<script setup lang="ts">
// Шапка карточки блока в редакторе (BlockEditor) и в редакторе копии (LockedBlock): ручка, сворачивание раздела,
// номер и число блоков свёрнутого раздела. Заголовок, выбор, сворачивание блока и действия — в слотах.
import { count, WORDS } from '#shared/plural'
import type { BlockType } from '#shared/types'

defineProps<{ change?: 'new' | 'changed'; type: BlockType; code?: string; level?: number; collapsed?: boolean; sectionSize?: number }>()
const emit = defineEmits<{ toggle: [] }>()
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 pr-2">
    <div class="block-heading flex min-w-0 flex-1 basis-52 items-center gap-1" :data-section-level="level || undefined">
      <div class="block-header-controls">
        <slot name="grip" />
        <button
          v-if="type === 'section'" type="button" class="row-control !text-primary"
          :aria-expanded="!collapsed" :title="collapsed ? 'Развернуть раздел' : 'Свернуть раздел'"
          :aria-label="collapsed ? 'Развернуть раздел' : 'Свернуть раздел'" @click="emit('toggle')"
        ><MaterialIcon name="expand" class="row-chevron" :class="{ '-rotate-90': collapsed }" /></button>
        <slot v-else name="compact" />
        <slot name="selection" />
      </div>
      <BlockNumber :code="code" :type="type" show-type />
      <slot name="title" />
    </div>
    <span v-if="change" class="tag" :class="change === 'new' ? 'bg-success-container text-on-success-container' : 'bg-warning-container text-on-warning-container'">{{ change === 'new' ? 'Новый' : 'Изменён' }}</span>
    <span v-if="type === 'section' && collapsed" class="text-body-small text-on-surface-variant">{{ count(sectionSize ?? 0, WORDS.block) }}</span>
    <slot />
  </div>
</template>
