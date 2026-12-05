<script setup lang="ts">
import { count, WORDS } from '#shared/plural'
export interface WorkbookItem {
  id: string
  title: string
  copies: number
  exercises: number
  theory: number
  iconUrl: string | null
}

defineProps<{ workbook: WorkbookItem }>()

</script>

<template>
  <!-- Элемент списка M3: grip · иконка · заголовок и подпись · действия -->
  <li class="row gap-1 bg-surface-container-lowest pr-2 pl-0.5" :data-id="workbook.id">
    <DragHandle data-grip :label="`Переместить тетрадь «${workbook.title}»`" />
    <NuxtLink :to="`/${workbook.exercises + workbook.theory ? 't' : 'e'}/${workbook.id}`" class="row-link flex min-h-16 min-w-0 flex-1 items-center gap-3 px-2 py-2">
      <WorkbookIcon :src="workbook.iconUrl" size="lg" />
      <span class="min-w-0">
        <span class="flex min-w-0 flex-wrap items-center gap-x-2">
          <span class="max-w-full truncate text-title-medium font-medium text-on-surface">{{ workbook.title }}</span>
        </span>
        <span class="block truncate text-body-medium text-on-surface-variant">
          {{ count(workbook.copies, WORDS.student) }} ·
          {{ count(workbook.exercises, WORDS.exercise) }} ·
          {{ count(workbook.theory, WORDS.theory) }}
        </span>
      </span>
    </NuxtLink>
    <NuxtLink class="icon-btn" :to="`/e/${workbook.id}`" title="Редактор" aria-label="Открыть в редакторе"><MaterialIcon name="edit" /></NuxtLink>
    <NuxtLink class="icon-btn" :to="`/t/${workbook.id}`" title="Занятие" aria-label="Открыть занятие"><MaterialIcon name="school" /></NuxtLink>
  </li>
</template>
