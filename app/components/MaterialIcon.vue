<script setup lang="ts">
// Material Symbols (Rounded). Набор иконок задаётся в scripts/build-icons.mjs.
import { ICONS } from '~/utils/icons.generated'

const props = defineProps<{ name: string }>()
const body = computed(() => ICONS[props.name] ?? ICONS.table)
</script>

<template>
  <svg viewBox="0 0 24 24" class="inline-block size-5 shrink-0" fill="currentColor" aria-hidden="true" v-html="body" />
</template>
