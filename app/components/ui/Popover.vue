<script setup lang="ts">
// Всплывающая поверхность с произвольным содержимым (настройки, формы, наборы кнопок).
// Позиция, отступ от краёв экрана, Esc, щелчок снаружи и возврат фокуса на кнопку — от Reka UI (Floating UI).
// Кнопка-триггер — слот #trigger (один элемент). Для списка действий используйте UiMenu.
import { PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui'

withDefaults(defineProps<{
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right'
  /** Классы поверхности: ширина, внутренние отступы */
  contentClass?: string
  label?: string
}>(), { align: 'end', side: 'bottom', contentClass: 'w-64' })
const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <PopoverRoot v-model:open="open">
    <PopoverTrigger as-child><slot name="trigger" :open="open" /></PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        :align="align" :side="side" :side-offset="6" :collision-padding="8" :aria-label="label"
        class="popover-surface ui-pop z-popover max-h-(--reka-popover-content-available-height) max-w-[calc(100vw-1rem)] overflow-x-hidden overflow-y-auto"
        :class="contentClass"
      >
        <slot :close="() => (open = false)" />
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
