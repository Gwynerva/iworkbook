<script setup lang="ts">
defineProps<{ index: number; open?: boolean; moving?: boolean; disabled?: boolean; empty?: boolean }>()
defineEmits<{ open: [button: HTMLButtonElement]; move: [] }>()
</script>

<template>
  <div :data-insert-gap="index" :data-empty="empty || undefined" class="relative flex h-11 items-center" :class="{ 'h-20': empty }">
    <button type="button" class="insert-block-area" :class="{ 'is-moving': moving }" :disabled="disabled"
      :aria-haspopup="moving ? undefined : 'dialog'" :aria-expanded="moving ? undefined : !!open" :aria-label="moving ? 'Переместить сюда' : 'Добавить блок…'"
      @click="moving ? $emit('move') : $emit('open', $event.currentTarget as HTMLButtonElement)">
      <MaterialIcon :name="moving ? 'move' : 'add'" /><span>{{ moving ? 'Переместить сюда' : 'Добавить блок…' }}</span>
    </button>
  </div>
</template>
