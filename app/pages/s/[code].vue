<script setup lang="ts">
// Страница ученика: вход по персональной ссылке, без регистрации.
const route = useRoute()
const code = String(route.params.code)
const { error } = await useFetch(`/api/s/${code}`)
</script>
<template>
  <div class="h-dvh overflow-y-auto" data-scroll-surface spellcheck="false">
    <div v-if="error" class="flex min-h-screen items-center justify-center px-4"><div class="card max-w-sm text-center text-body-large">Ссылка недействительна. Попросите у учителя новую.</div></div>
    <CopyView v-else :code="code" />
  </div>
</template>
