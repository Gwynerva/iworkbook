<script setup lang="ts">
import { count, WORDS } from '#shared/plural'
// busy — удаление идёт: держит родитель, чтобы после ошибки кнопку можно было нажать снова
const props = defineProps<{ title: string; students: number; busy?: boolean }>()
const emit = defineEmits<{ cancel: []; confirm: [] }>()
const studentsText = computed(() => {
  const n = props.students
  return n ? `Вместе с ней будут удалены тетради ${count(n, WORDS.studentGen)} и все их ответы.` : 'Учеников в тетради нет.'
})
</script>

<template>
  <UiDialog alert danger icon="delete" :title="`Удалить тетрадь «${title}»?`" :subtitle="`${studentsText} Отменить удаление будет нельзя.`" @close="emit('cancel')">
    <template #actions>
      <button type="button" class="btn-text" @click="emit('cancel')">Отмена</button>
      <button type="button" class="btn-danger" :disabled="busy" @click="emit('confirm')"><UiSpinner v-if="busy" size="sm" class="[--md-primary:currentColor]" />Удалить навсегда</button>
    </template>
  </UiDialog>
</template>
