<script setup lang="ts">
import type { Block } from '#shared/types'

defineProps<{ block: Block<'theory'>; answers?: boolean }>()
</script>

<template>
  <!-- HTML теории очищен сервером при сохранении -->
  <div class="rich" v-html="block.content.html" />
</template>
