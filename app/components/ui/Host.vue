<script setup lang="ts">
// Один на приложение (app.vue): показывает диалоги useDialogs() по очереди и уведомления внизу экрана.
const { queue, notices, dismiss } = useDialogs()
const current = computed(() => queue.value[0])
const text = ref('')
watch(current, (request) => { text.value = request?.kind === 'prompt' ? request.value ?? '' : '' }, { immediate: true })

function finish(ok: boolean) {
  const request = current.value
  if (!request) return
  queue.value = queue.value.slice(1)
  if (request.kind === 'confirm') request.resolve(ok)
  else request.resolve(ok ? text.value.trim() : null)
}
</script>

<template>
  <UiDialog
    v-if="current" :key="current.id" size="sm" :title="current.title" :subtitle="current.text"
    :alert="current.kind === 'confirm'" :icon="current.kind === 'confirm' && current.danger ? 'delete' : undefined" danger
    @close="finish(false)"
  >
    <form v-if="current.kind === 'prompt'" id="ui-prompt-form" @submit.prevent="finish(true)">
      <label class="block">
        <span class="field-label">{{ current.label }}</span>
        <input v-model="text" class="input" :placeholder="current.placeholder" :maxlength="current.maxlength" autofocus @focus="($event.target as HTMLInputElement).select()" />
      </label>
    </form>
    <template #actions>
      <button type="button" class="btn-text" @click="finish(false)">{{ (current.kind === 'confirm' && current.cancelLabel) || 'Отмена' }}</button>
      <button v-if="current.kind === 'prompt'" type="submit" form="ui-prompt-form" class="btn-filled">{{ current.confirmLabel || 'Сохранить' }}</button>
      <button v-else type="button" :class="current.danger ? 'btn-danger' : 'btn-filled'" @click="finish(true)">{{ current.confirmLabel || 'Да' }}</button>
    </template>
  </UiDialog>

  <UiTooltipHost />

  <Teleport to="body">
    <TransitionGroup tag="div" name="snack" class="pointer-events-none fixed inset-x-0 bottom-0 z-snackbar flex flex-col items-center gap-2 p-4" aria-live="polite">
      <div
        v-for="n in notices" :key="n.id" :role="n.error ? 'alert' : 'status'"
        class="pointer-events-auto flex w-full max-w-md items-center gap-2 rounded-xs py-1 pr-1 pl-4 text-body-medium shadow-elev-3"
        :class="n.error ? 'bg-error-container text-on-error-container' : 'bg-inverse-surface text-inverse-on-surface'"
      >
        <span class="min-w-0 flex-1 py-2 [overflow-wrap:anywhere]">{{ n.text }}</span>
        <button type="button" class="icon-btn !text-current" title="Закрыть" aria-label="Закрыть уведомление" @click="dismiss(n.id)"><MaterialIcon name="close" /></button>
      </div>
    </TransitionGroup>
  </Teleport>
</template>
