<script setup lang="ts">
const props = defineProps<{ selected: Set<string>; id: string; code?: string }>()
function toggle(event: Event) {
  if ((event.target as HTMLInputElement).checked) props.selected.add(props.id)
  else props.selected.delete(props.id)
}
</script>
<template>
  <label class="row-control cursor-pointer">
    <input type="checkbox" :checked="selected.has(id)" :aria-label="`Выбрать блок ${code || ''}`" @change="toggle" />
  </label>
</template>
