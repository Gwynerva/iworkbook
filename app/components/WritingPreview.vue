<script setup lang="ts">
import { writingPreview } from '~/utils/writingEditor'
const props = defineProps<{ html: string }>()
const content = computed(() => writingPreview(props.html))
</script>
<template><div class="rich min-w-0 [overflow-wrap:anywhere]" v-html="content" /></template>
