<script setup lang="ts">
// Круговой прогресс без цифры: заполняется против часовой стрелки от верхней точки, заливка — цвет акцента.
// В слот можно положить иконку — кольцо обведёт её (так понятно, к чему относится прогресс).
// Только картинка (aria-hidden): что он значит, говорит кнопка и её подсказка.
const props = withDefaults(defineProps<{ value: number; size?: number; stroke?: number }>(), { size: 24, stroke: 3 })
const r = computed(() => (props.size - props.stroke) / 2)
const c = computed(() => 2 * Math.PI * r.value)
const filled = computed(() => Math.max(0, Math.min(100, props.value || 0)))
</script>

<template>
  <span class="relative inline-grid shrink-0 place-items-center" :style="{ width: `${size}px`, height: `${size}px` }">
    <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`" class="absolute inset-0" aria-hidden="true">
      <circle :cx="size / 2" :cy="size / 2" :r="r" fill="none" :stroke-width="stroke" class="ui-progress-ring-track" />
      <!-- поворот на −90°: старт в 12 часов; отражение после поворота: заполнение против часовой -->
      <g :transform="`rotate(-90 ${size / 2} ${size / 2}) scale(1 -1) translate(0 ${-size})`">
        <circle
          v-if="filled > 0" :cx="size / 2" :cy="size / 2" :r="r" fill="none" :stroke-width="stroke" stroke-linecap="round"
          class="ui-progress-ring-fill" :stroke-dasharray="c" :stroke-dashoffset="c * (1 - filled / 100)"
        />
      </g>
    </svg>
    <slot />
  </span>
</template>

<style>
.ui-progress-ring-track { stroke: var(--ring-track, var(--md-secondary-container)); }
.ui-progress-ring-fill { stroke: var(--md-primary); transition: stroke-dashoffset .3s cubic-bezier(.2, 0, 0, 1); }
@media (prefers-reduced-motion: reduce) { .ui-progress-ring-fill { transition: none; } }
</style>
