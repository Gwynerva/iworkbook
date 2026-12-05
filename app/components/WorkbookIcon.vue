<script setup lang="ts">
// Иконка тетради или сайта: загруженная картинка либо значок Material Symbols по умолчанию.
// busy — идёт загрузка новой картинки: поверх иконки индикатор загрузки
withDefaults(defineProps<{ src?: string | null; size?: 'sm' | 'md' | 'lg'; fallback?: string; busy?: boolean }>(), { src: null, size: 'md', fallback: 'book' })
</script>

<template>
  <span
    class="relative grid shrink-0 place-items-center overflow-hidden bg-secondary-container text-on-secondary-container"
    :class="{ 'size-6 rounded-xs': size === 'sm', 'size-8 rounded-sm': size === 'md', 'size-10 rounded-md': size === 'lg' }"
    aria-hidden="true"
  >
    <img v-if="src" :src="src" alt="" class="size-full object-cover" />
    <MaterialIcon v-else :name="fallback" :class="size === 'sm' ? '!size-4' : size === 'md' ? '!size-5' : '!size-6'" />
    <span v-if="busy" class="absolute inset-0 grid place-items-center bg-secondary-container/80"><UiSpinner :size="size === 'lg' ? 'md' : 'sm'" /></span>
  </span>
</template>
