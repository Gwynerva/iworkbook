<script setup lang="ts">
// Настройки отображения — одни и те же на всех экранах: тема, акцентный цвет и (в тетради) масштаб.
// Всё хранится в браузере посетителя.
import type { ColorMode } from '~/composables/useColorMode'

withDefaults(defineProps<{ trigger?: 'icon-btn' | 'tool-button' }>(), { trigger: 'icon-btn' })
/** Масштаб тетради, %. Не передан — строки «Масштаб» нет (кабинет, вход). */
const scale = defineModel<number>('scale')

const { mode, set: setMode } = useColorMode()
const { accent, accents, set: setAccent } = useAccent()
const modes: { value: ColorMode; label: string; icon: string }[] = [
  { value: 'system', label: 'Авто', icon: 'contrast' },
  { value: 'light', label: 'Светлая', icon: 'light' },
  { value: 'dark', label: 'Тёмная', icon: 'dark' },
]
const scales = [80, 90, 100, 110, 120, 125, 130, 140].map((n) => ({ value: n, label: `${n}%` }))

/** Стрелки переводят фокус и выбор внутри группы, как у радиокнопок */
function arrows(e: KeyboardEvent) {
  const step = ['ArrowRight', 'ArrowDown'].includes(e.key) ? 1 : ['ArrowLeft', 'ArrowUp'].includes(e.key) ? -1 : 0
  if (!step) return
  e.preventDefault()
  const items = [...(e.currentTarget as HTMLElement).querySelectorAll<HTMLElement>('[role=radio]')]
  const next = items[(items.indexOf(e.target as HTMLElement) + step + items.length) % items.length]
  next?.focus()
  next?.click()
}
</script>

<template>
  <UiPopover label="Настройки отображения" content-class="w-80">
    <template #trigger>
      <button type="button" :class="trigger" title="Настройки отображения" aria-label="Настройки отображения"><MaterialIcon name="settings" /></button>
    </template>
    <div class="grid gap-4">
      <section>
        <h3 id="settings-theme" class="field-label">Тема</h3>
        <div class="segmented w-full" role="radiogroup" aria-labelledby="settings-theme" @keydown="arrows">
          <button v-for="m in modes" :key="m.value" type="button" role="radio" :aria-checked="mode === m.value" :tabindex="mode === m.value ? 0 : -1" :title="m.value === 'system' ? 'Как в системе' : undefined" @click="setMode(m.value)">
            <MaterialIcon :name="m.icon" class="!size-4.5" />{{ m.label }}
          </button>
        </div>
      </section>
      <section>
        <h3 id="settings-accent" class="field-label">Цвет</h3>
        <div class="grid grid-cols-5 justify-items-center gap-y-2" role="radiogroup" aria-labelledby="settings-accent" @keydown="arrows">
          <button
            v-for="a in accents" :key="a.id" type="button" role="radio"
            class="accent-swatch" :style="{ '--swatch': a.swatch }"
            :aria-checked="accent === a.id" :tabindex="accent === a.id ? 0 : -1"
            :title="a.label" :aria-label="a.label" @click="setAccent(a.id)"
          ><MaterialIcon v-if="accent === a.id" name="check" class="!size-5" /></button>
        </div>
      </section>
      <section v-if="scale !== undefined" class="flex items-center justify-between gap-3">
        <h3 class="text-label-large text-on-surface-variant">Масштаб</h3>
        <UiSelect v-model="scale" :options="scales" label="Масштаб" class="!w-28" />
      </section>
    </div>
  </UiPopover>
</template>
