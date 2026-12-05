<script setup lang="ts">
import { blockNumbers } from '#shared/sections'
import { blockTitle } from '#shared/blocks/registry'
import type { Block } from '#shared/types'
import { blockUi } from '~/blocks/registry'

// Печать выбранных блоков; в диалоге браузера можно сохранить PDF.
definePageMeta({ middleware: 'teacher' })

const route = useRoute()
const withAnswers = route.query.answers === '1'
const only = new Set(typeof route.query.blocks === 'string' ? route.query.blocks.split(',').map(id=>id.trim()).filter(Boolean) : [])
const orientation = route.query.orientation === 'landscape' ? 'landscape' : 'portrait'
const margin = Math.max(0.5, Math.min(5, Number(route.query.margin) || 2))

const { data } = await useFetch<{ title: string; iconUrl?: string | null; blocks: Block[] }>(`/api/workbooks/${route.params.id}`)
useWorkbookFavicon(() => data.value?.iconUrl)
const numbers = computed(() => blockNumbers(data.value?.blocks ?? []))
const blocks = computed(() => (data.value?.blocks ?? []).filter((b) => only.has(b.id)))

useHead({ title: () => pageTitle(withAnswers ? 'Печать с ответами' : 'Печать', data.value?.title) })

useHead({ style: [{ innerHTML: `@page { size: A4 ${orientation}; margin: ${margin}cm; }` }] })

function print() {
  window.print()
}
</script>

<template>
  <div v-if="data && blocks.length" class="print-page mx-auto max-w-3xl bg-surface-container-lowest px-4 py-6 sm:px-8 sm:py-8">
    <div class="no-print mb-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md bg-secondary-container px-4 py-2 text-body-medium text-on-secondary-container">
      <span>A4, {{ orientation === 'landscape' ? 'горизонтально' : 'вертикально' }}, поля {{ margin }} см. В окне печати можно сохранить PDF.</span>
      <button class="btn-filled shrink-0" @click="print">Печать / PDF</button>
    </div>

    <h1 class="mb-6 text-2xl font-semibold">{{ data.title }}<span v-if="withAnswers" class="text-on-surface-variant"> — ответы</span></h1>

    <section v-for="b in blocks" :key="b.id" class="print-block mb-8">
      <h2 v-if="b.type === 'section'" class="mt-10 border-b-2 border-outline pb-1 text-xl font-bold">{{numbers.get(b.id)}} {{ b.title || 'Раздел' }}</h2>
      <h2 v-else class="mb-2 text-lg font-semibold"><span class="mr-2">{{ numbers.get(b.id) }}</span>{{ blockTitle(b) }}</h2>
      <component :is="blockUi(b.type).print" v-if="blockUi(b.type).print" :block="b" :answers="withAnswers" />
    </section>
  </div>
  <div v-else class="mx-auto max-w-lg p-6"><h1 class="text-title-large">Выберите блоки для печати в редакторе</h1><NuxtLink class="btn-outlined mt-4" :to="`/e/${route.params.id}`">Открыть редактор</NuxtLink></div>
</template>

<style>
@media print {
  .no-print {
    display: none !important;
  }
  body {
    background: white !important;
  }
  .print-page {
    padding: 0 !important;
    max-width: none !important;
  }
  .print-block {
    break-inside: avoid;
  }
  .exercise .gap {
    background: transparent !important;
  }
}
</style>
