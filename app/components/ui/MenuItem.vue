<script setup lang="ts">
// Пункт UiMenu: иконка слева, подпись, галочка справа у выбранного.
import { DropdownMenuItem } from 'reka-ui'

defineProps<{ icon?: string; selected?: boolean; disabled?: boolean; danger?: boolean }>()
defineEmits<{ select: [] }>()
</script>

<template>
  <DropdownMenuItem
    class="menu-item" :class="{ 'menu-item-selected': selected, '!text-error': danger }"
    :disabled="disabled" :aria-current="selected ? 'true' : undefined"
    @select="$emit('select')"
  >
    <MaterialIcon v-if="icon" :name="icon" />
    <span class="min-w-0 flex-1"><slot /></span>
    <MaterialIcon v-if="selected" name="check" />
  </DropdownMenuItem>
</template>
