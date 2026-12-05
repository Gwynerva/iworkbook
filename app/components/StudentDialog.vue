<script setup lang="ts">
// Окно «Ученик»: данные ученика — имя и ссылка для входа. Открывается значком редактирования
// на карточке в ленте занятия и в шапке панели ученика. Статистики здесь нет: она в экране статистики панели.
import { initials, presenceText, studentLink, studentStyle, type Presence } from '#shared/students'

const props = defineProps<{
  student: { id: string; alias: string; linkCode: string }
  color?: string
  presence: Presence
}>()
// Ленту и шапки панелей обновляет сам сервер (workbookChanged), поэтому событий об изменениях нет
const emit = defineEmits<{ close: []; edit: [] }>()
const { confirm, notify } = useDialogs()
const { attempt } = useApi()
const { copied, copy } = useCopyText()

const name = ref(props.student.alias)
const busy = ref(false)
const url = computed(() => studentLink(props.student.linkCode, location.origin))
const changed = computed(() => !!name.value.trim() && name.value.trim() !== props.student.alias)

async function action(body: Record<string, unknown>) {
  busy.value = true
  const ok = await attempt(async () => { await $fetch(`/api/copies/${props.student.id}/action`, { method: 'POST', body }); return true })
  busy.value = false
  return !!ok
}
async function save() {
  if (!changed.value) { emit('close'); return }
  if (await action({ type: 'rename', alias: name.value.trim() })) emit('close')
}
async function relink() {
  if (!(await confirm({ title: 'Выдать новую ссылку?', text: 'Старая ссылка ученика перестанет работать.', confirmLabel: 'Выдать' }))) return
  if (await action({ type: 'relink' })) notify('Новая ссылка готова')
}
async function remove() {
  if (!(await confirm({ title: `Удалить ученика «${props.student.alias}»?`, text: 'Его тетрадь и все ответы будут удалены. Отменить это нельзя.', confirmLabel: 'Удалить', danger: true }))) return
  if (await action({ type: 'delete' })) emit('close')
}
</script>

<template>
  <UiDialog size="sm" :title="student.alias" @close="emit('close')">
    <template #title>
      <span class="student-identity flex min-w-0 items-center gap-3" :style="studentStyle(color, student.id)">
        <span class="relative grid size-10 shrink-0 place-items-center rounded-full bg-(--student-accent) text-title-small font-medium text-surface" aria-hidden="true">
          {{ initials(student.alias) }}
          <span class="absolute -right-0.5 -bottom-0.5 size-3.5 rounded-full border-2 border-surface-container-high" :class="presence === null ? 'bg-outline-variant' : presence === 'active' ? 'bg-success' : presence ? 'bg-warning' : 'bg-outline'" />
        </span>
        <span class="min-w-0">
          <span class="student-name block truncate text-title-large">{{ student.alias }}</span>
          <span class="block truncate text-body-small text-on-surface-variant">{{ presenceText(presence) }}</span>
        </span>
      </span>
    </template>

    <form :id="`student-form-${student.id}`" class="space-y-5" @submit.prevent="save">
      <div>
        <label class="field-label" :for="`student-name-${student.id}`">Имя</label>
        <input :id="`student-name-${student.id}`" v-model="name" class="input-md w-full" maxlength="80" required autocomplete="off" />
      </div>
      <div>
        <label class="field-label" :for="`student-link-${student.id}`">Ссылка для входа</label>
        <div class="relative">
          <input :id="`student-link-${student.id}`" class="input-md w-full pr-12 text-on-surface-variant" :value="url" readonly @focus="($event.target as HTMLInputElement).select()" />
          <button type="button" class="icon-btn absolute top-1/2 right-1 -translate-y-1/2" :title="copied ? 'Ссылка скопирована' : 'Скопировать ссылку'" aria-label="Скопировать ссылку" @click="copy(url)"><MaterialIcon :name="copied ? 'check' : 'link'" /></button>
        </div>
        <div class="mt-1 flex items-center justify-between gap-2">
          <p class="text-body-small text-on-surface-variant">Ученик входит по ней без пароля.</p>
          <button type="button" class="btn-text btn-sm -mr-3 shrink-0" :disabled="busy" @click="relink">Выдать новую</button>
        </div>
      </div>
      <div>
        <button type="button" class="btn-outlined w-full" @click="emit('edit')"><MaterialIcon name="edit" />Редактировать тетрадь ученика</button>
        <p class="mt-1 text-body-small text-on-surface-variant">Личные упражнения, теория и разделы — только для этого ученика.</p>
      </div>
    </form>

    <template #actions>
      <button type="button" class="btn-text mr-auto -ml-3 !text-error" :disabled="busy" @click="remove">Удалить</button>
      <button type="button" class="btn-text" @click="emit('close')">Отмена</button>
      <button type="submit" class="btn-filled" :form="`student-form-${student.id}`" :disabled="busy || !changed">Сохранить</button>
    </template>
  </UiDialog>
</template>
