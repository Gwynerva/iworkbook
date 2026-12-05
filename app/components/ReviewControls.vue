<script setup lang="ts">
// «Готово» ставит и снимает только учитель; ученик видит лишь тихую метку.
// «Заново» стирает ответы: ученику доступно, пока учитель не засчитал упражнение.
defineProps<{ teacher: boolean; done?: boolean; started?: boolean }>()
defineEmits<{ done: [done: boolean]; reset: [] }>()
</script>
<template>
  <div class="review-controls">
    <button v-if="started && (teacher || !done)" class="block-action" title="Стереть все ответы и начать упражнение заново" aria-label="Начать заново" @click="$emit('reset')"><MaterialIcon name="restart" /><span class="block-action-label">Заново</span></button>
    <template v-if="teacher">
      <template v-if="done">
        <span class="review-status text-success"><MaterialIcon name="check" />Засчитано</span>
        <button class="block-action" title="Снять «Готово»: поля снова открыты для ученика и учителя" @click="$emit('done', false)"><MaterialIcon name="undo" />Отменить</button>
      </template>
      <button v-else class="block-action review-done" title="Засчитать упражнение: поля закроются, результат попадёт в статистику" @click="$emit('done', true)"><MaterialIcon name="check" />Готово</button>
    </template>
    <span v-else-if="done" class="review-status text-on-surface-variant" title="Учитель засчитал упражнение"><MaterialIcon name="check" />Проверено</span>
  </div>
</template>
