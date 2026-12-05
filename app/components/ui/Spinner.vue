<script setup lang="ts">
// Единственный индикатор загрузки на сайте: круговой индикатор M3 без процента — дуга цвета акцента
// меняет длину и вращается. sm — в кнопке, md — в области, lg — на весь экран.
// Тот же рисунок (без Vue) — в app/spa-loading-template.html, пока грузится сам сайт.
withDefaults(defineProps<{ size?: 'sm' | 'md' | 'lg'; label?: string }>(), { size: 'md', label: 'Загрузка' })
const PX = { sm: 16, md: 24, lg: 48 }
</script>

<template>
  <span class="ui-spinner inline-block shrink-0" role="status" :aria-label="label" :style="{ width: `${PX[size]}px`, height: `${PX[size]}px` }">
    <svg viewBox="0 0 48 48" class="block size-full" aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="none" :stroke-width="size === 'sm' ? 6 : 4.5" stroke-linecap="round" />
    </svg>
  </span>
</template>

<style>
.ui-spinner svg { animation: ui-spinner-rotate 1.4s linear infinite; }
.ui-spinner circle { stroke: var(--md-primary); stroke-dasharray: 1 126; stroke-dashoffset: 0; animation: ui-spinner-arc 1.4s cubic-bezier(.4, 0, .2, 1) infinite; }
@keyframes ui-spinner-rotate { to { transform: rotate(360deg); } }
@keyframes ui-spinner-arc {
  0% { stroke-dasharray: 1 126; stroke-dashoffset: 0; }
  50% { stroke-dasharray: 90 126; stroke-dashoffset: -20; }
  100% { stroke-dasharray: 90 126; stroke-dashoffset: -125; }
}
@media (prefers-reduced-motion: reduce) {
  .ui-spinner svg { animation: none; }
  .ui-spinner circle { stroke-dasharray: 60 126; animation: ui-spinner-breathe 2s ease-in-out infinite; }
  @keyframes ui-spinner-breathe { 50% { opacity: .35; } }
}
</style>
