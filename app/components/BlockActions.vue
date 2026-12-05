<script setup lang="ts">
import { FEEDBACK_LABELS, type FeedbackMode } from '#shared/types'
const MODES: { value: FeedbackMode; label: string }[] = [{ value: 'off', label: 'Без проверки' }, { value: 'highlight', label: 'Ошибки' }, { value: 'autocorrect', label: 'Ошибки + ответы' }]
defineProps<{ hidden?: boolean; manual?: boolean; inHomework?:boolean; exercise: boolean; feedback: FeedbackMode }>()
defineEmits<{ hide: []; feedback: [mode: FeedbackMode]; homework: [] }>()
</script>
<template>
  <div class="block-toolbar" aria-label="Действия с блоком">
    <button class="block-action" :title="hidden ? 'Показать ученику' : 'Скрыть от ученика'" :aria-label="hidden ? 'Показать ученику' : 'Скрыть от ученика'" @click="$emit('hide')"><MaterialIcon :name="hidden ? 'visibility' : 'visibility_off'" /><span class="block-action-label">{{ hidden ? 'Показать' : 'Скрыть' }}</span></button>
    <UiSelect
      v-if="exercise && !manual" class="!h-9 !w-auto max-w-56 min-w-0 flex-1 !rounded-full !border-outline-variant !text-label-medium text-on-surface-variant"
      icon="checklist" :label="`Проверка: ${FEEDBACK_LABELS[feedback]}`" :model-value="feedback" :options="MODES"
      @update:model-value="$emit('feedback', $event as FeedbackMode)"
    />
    <span v-else class="flex-1" />
    <!-- Блок, уже заданный в ДЗ, отмечен плашкой в шапке: вторая кнопка «В ДЗ» рядом не нужна -->
    <button v-if="!inHomework" class="block-action ml-auto" title="Добавить в домашнее задание" aria-label="Добавить в домашнее задание" @click="$emit('homework')"><MaterialIcon name="homework" /><span class="block-action-label">В ДЗ</span></button>


  </div>
</template>
