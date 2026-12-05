<script setup lang="ts">
// Кнопка «Свернуть все блоки / Развернуть все блоки»; вид кнопки (класс) задаёт место, где она стоит
defineProps<{ all: boolean }>()
</script>

<template>
  <button type="button" :title="all ? 'Развернуть все блоки' : 'Свернуть все блоки'" :aria-label="all ? 'Развернуть все блоки' : 'Свернуть все блоки'"><MaterialIcon :name="all ? 'expand' : 'collapse'" /></button>
</template>
