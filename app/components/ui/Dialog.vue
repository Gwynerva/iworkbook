<script setup lang="ts">
// Модальное окно M3. Показывается, пока смонтировано (родитель управляет через v-if) и просит закрыться
// событием close: Esc, щелчок по подложке, крестик. Ловушка фокуса, возврат фокуса и блокировка прокрутки
// страницы — от Reka UI. Шапка и кнопки (#actions) закреплены, прокручивается только содержимое;
// на телефоне окно занимает всю ширину с полем 16px.
import { DialogClose, DialogContent, DialogDescription, DialogOverlay, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'

withDefaults(defineProps<{
  title: string
  /** Пояснение под заголовком */
  subtitle?: string
  size?: 'sm' | 'md' | 'lg' | 'xl'
  /** Подтверждение опасного действия: щелчок по подложке не закрывает окно */
  alert?: boolean
  /** Круглая иконка слева от заголовка */
  icon?: string
  danger?: boolean
  closable?: boolean
}>(), { size: 'md', closable: true })
const emit = defineEmits<{ close: [] }>()

const WIDTH = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-lg', xl: 'max-w-3xl' }

// Окно убирает родитель (v-if), поэтому анимацию закрытия доигрывают копии подложки и окна:
// они остаются на долю секунды с data-state="closed" и удаляются по окончании анимации.
const overlay = ref<{ $el?: HTMLElement }>(), content = ref<{ $el?: HTMLElement }>()
onBeforeUnmount(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
  for (const source of [overlay.value?.$el, content.value?.$el]) {
    if (!(source instanceof HTMLElement) || !source.isConnected) continue
    const ghost = source.cloneNode(true) as HTMLElement
    ghost.dataset.state = 'closed'
    ghost.setAttribute('aria-hidden', 'true')
    ghost.inert = true
    ghost.style.pointerEvents = 'none'
    ghost.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'))
    ghost.removeAttribute('id')
    document.body.appendChild(ghost)
    const remove = () => ghost.remove()
    ghost.addEventListener('animationend', (e) => e.target === ghost && remove())
    setTimeout(remove, 400)
  }
})
</script>

<template>
  <DialogRoot :open="true" @update:open="(v) => !v && emit('close')">
    <DialogPortal>
      <DialogOverlay ref="overlay" class="ui-fade fixed inset-0 z-dialog bg-scrim/40" />
      <DialogContent
        ref="content"
        class="dialog-surface ui-rise fixed top-1/2 left-1/2 z-dialog flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] -translate-x-1/2 -translate-y-1/2 flex-col"
        :class="WIDTH[size]"
        :role="alert ? 'alertdialog' : 'dialog'"
        v-bind="subtitle ? {} : { 'aria-describedby': undefined }"
        @interact-outside="(e) => alert && e.preventDefault()"
      >
        <header class="flex shrink-0 items-start gap-3 px-6 pt-6 pb-4">
          <span v-if="icon" class="grid size-10 shrink-0 place-items-center rounded-full" :class="danger ? 'bg-error-container text-on-error-container' : 'bg-secondary-container text-on-secondary-container'"><MaterialIcon :name="icon" /></span>
          <div class="min-w-0 flex-1" :class="{ 'pt-1': icon }">
            <DialogTitle class="text-title-large text-on-surface [overflow-wrap:anywhere]"><slot name="title">{{ title }}</slot></DialogTitle>
            <DialogDescription v-if="subtitle" class="mt-1 text-body-medium text-on-surface-variant [overflow-wrap:anywhere]">{{ subtitle }}</DialogDescription>
          </div>
          <DialogClose v-if="closable && !alert" class="icon-btn -mt-2 -mr-2" title="Закрыть" aria-label="Закрыть"><MaterialIcon name="close" /></DialogClose>
        </header>
        <div class="min-h-0 flex-1 overflow-y-auto px-6" :class="$slots.actions ? 'pb-2' : 'pb-6'"><slot /></div>
        <footer v-if="$slots.actions" class="flex shrink-0 flex-wrap justify-end gap-2 px-6 pt-4 pb-6"><slot name="actions" /></footer>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
