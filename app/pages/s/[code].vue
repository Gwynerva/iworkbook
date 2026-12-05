<script setup lang="ts">
// Страница ученика: вход по персональной ссылке, без регистрации.
definePageMeta({ key: route => route.path })
const route = useRoute()
const code = String(route.params.code)
const copyView = ref<InstanceType<typeof import('~/components/CopyView.vue').default>>()
const request = useFetch(`/api/s/${code}`)
useHead({ title: () => request.error.value ? 'Тетрадь недоступна' : copyView.value?.studentPageTitle ?? 'Тетрадь' })
const { error } = await request
</script>
<template>
  <div class="h-dvh overflow-y-auto" data-scroll-surface spellcheck="false">
    <div v-if="error" class="flex min-h-screen items-center justify-center px-4"><div class="card max-w-sm text-center text-body-large">Ссылка недействительна. Попросите у учителя новую.</div></div>
    <CopyView v-else ref="copyView" :code="code" />
  </div>
</template>
