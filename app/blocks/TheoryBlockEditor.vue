<script setup lang="ts">
import type { TheoryContent } from '#shared/types'

defineProps<{ type: 'theory' }>()
const content = defineModel<TheoryContent>({ required: true })
</script>

<template>
  <TheoryEditor :model-value="content.html" @update:model-value="content = { html: $event }" />
</template>
