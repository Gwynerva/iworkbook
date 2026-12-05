<script setup lang="ts">
import type { ExerciseBase } from '#shared/blocks/types'
const content = defineModel<ExerciseBase>({ required: true })
</script>
<template><WritingField label="Исходный текст" :model-value="content.text" @update:model-value="content = { ...content, text: $event }" /></template>
