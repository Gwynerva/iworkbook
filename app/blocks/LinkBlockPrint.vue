<script setup lang="ts">
import type { Block } from '#shared/types'

defineProps<{ block: Block<'link'>; answers?: boolean }>()
</script>

<template>
  <p>{{ block.content.label || (block.content.url ? '' : 'Файл') }} <span class="text-on-surface-variant">{{ block.content.url }}</span></p>
</template>
