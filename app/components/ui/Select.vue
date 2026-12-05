<script setup lang="ts" generic="T extends string | number">
// Выпадающий список вместо нативного <select>: выглядит как поле, список — как меню M3.
// Клавиатура (стрелки, набор по буквам, Enter, Esc) и позиционирование — от Reka UI.
import { SelectContent, SelectItem, SelectItemIndicator, SelectItemText, SelectPortal, SelectRoot, SelectTrigger, SelectValue, SelectViewport } from 'reka-ui'

withDefaults(defineProps<{
  options: { value: T; label: string; disabled?: boolean }[]
  label: string
  /** Высота поля: lg 56 · md 48 · sm 40 */
  size?: 'lg' | 'md' | 'sm'
  /** Иконка перед значением */
  icon?: string
  disabled?: boolean
}>(), { size: 'sm' })
const model = defineModel<T>({ required: true })
// class и прочие атрибуты относятся к самому полю, а не к невидимому корню
defineOptions({ inheritAttrs: false })

const SIZE = { lg: 'input', md: 'input-md', sm: 'input-sm' }
</script>

<template>
  <SelectRoot v-model="model" :disabled="disabled">
    <SelectTrigger v-bind="$attrs" class="select-trigger" :class="SIZE[size]" :aria-label="label" :title="label">
      <MaterialIcon v-if="icon" :name="icon" class="shrink-0 text-on-surface-variant" />
      <span class="min-w-0 flex-1 truncate"><SelectValue /></span>
      <MaterialIcon name="expand" class="row-chevron text-on-surface-variant" />
    </SelectTrigger>
    <SelectPortal>
      <SelectContent position="popper" :side-offset="4" :collision-padding="8" class="menu-surface ui-pop z-popover max-h-(--reka-select-content-available-height) min-w-(--reka-select-trigger-width) max-w-[calc(100vw-1rem)]">
        <SelectViewport>
          <SelectItem v-for="o in options" :key="o.value" :value="o.value" :disabled="o.disabled" class="menu-item !min-h-10 data-[state=checked]:bg-secondary-container data-[state=checked]:text-on-secondary-container">
            <SelectItemText class="min-w-0 flex-1">{{ o.label }}</SelectItemText>
            <SelectItemIndicator><MaterialIcon name="check" /></SelectItemIndicator>
          </SelectItem>
        </SelectViewport>
      </SelectContent>
    </SelectPortal>
  </SelectRoot>
</template>
