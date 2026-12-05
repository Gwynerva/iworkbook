<script setup lang="ts">
// Меню действий M3: кнопка-триггер в слоте #trigger, пункты — UiMenuItem.
// Стрелки, Home/End, набор по первой букве, Esc, щелчок снаружи, возврат фокуса — от Reka UI.
import { DropdownMenuContent, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuTrigger } from 'reka-ui'

withDefaults(defineProps<{
  align?: 'start' | 'center' | 'end'
  side?: 'top' | 'bottom' | 'left' | 'right'
  contentClass?: string
  label?: string
}>(), { align: 'end', side: 'bottom', contentClass: 'min-w-52' })
const open = defineModel<boolean>('open', { default: false })
</script>

<template>
  <DropdownMenuRoot v-model:open="open" :modal="false">
    <DropdownMenuTrigger as-child><slot name="trigger" :open="open" /></DropdownMenuTrigger>
    <DropdownMenuPortal>
      <DropdownMenuContent
        :align="align" :side="side" :side-offset="4" :collision-padding="8" :aria-label="label"
        class="menu-surface ui-pop z-popover max-h-(--reka-dropdown-menu-content-available-height) max-w-[calc(100vw-1rem)] overflow-y-auto outline-none"
        :class="contentClass"
      >
        <slot />
      </DropdownMenuContent>
    </DropdownMenuPortal>
  </DropdownMenuRoot>
</template>
