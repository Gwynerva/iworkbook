<script setup lang="ts">
// Тетрадь у учителя: /e/:id — редактор, /t/:id — занятие (панели учеников; ?student=<id> открывает ученика).
// Одна страница на оба адреса: переключение редактор ↔ занятие не пересоздаёт WorkbookZone и не рвёт соединение.
definePageMeta({ path: '/:mode(e|t)/:id', middleware: 'teacher' })
const route = useRoute()
const mode = computed(() => (route.params.mode === 'e' ? 'edit' : 'study'))
</script>
<template><WorkbookZone :key="String(route.params.id)" :id="String(route.params.id)" :mode="mode" /></template>
