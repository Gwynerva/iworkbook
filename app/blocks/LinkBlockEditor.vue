<script setup lang="ts">
import type { LinkContent } from '#shared/types'

defineProps<{ type: 'link' }>()
const content = defineModel<LinkContent>({ required: true })
const patch = usePatch(content)
/** Файлы, которые есть на сайте, — чтобы отметить ссылку на пропавший файл (даёт редактор тетради) */
const available = inject<Ref<string[]> | undefined>('availableFileIds', undefined)

const picking = ref(false)
const picked = ref<string[]>([])
const missing = computed(() => !!available?.value && !available.value.includes(content.value.fileId) && !picked.value.includes(content.value.fileId))

function chooseFile(file: { id: string }) {
  picked.value.push(file.id)
  patch({ fileId: file.id })
  picking.value = false
}
</script>

<template>
  <div class="space-y-3">
    <input :value="content.url" class="input" placeholder="Адрес сайта: https://…" @input="patch({ url: ($event.target as HTMLInputElement).value })" />
    <input :value="content.label" class="input" placeholder="Текст ссылки" @input="patch({ label: ($event.target as HTMLInputElement).value })" />
    <div class="flex flex-wrap items-center gap-2 text-body-medium">
      <span class="text-on-surface-variant">или документ с сайта:</span>
      <span v-if="content.fileId" class="rounded-sm bg-secondary-container px-2 py-1 text-label-large text-on-secondary-container">{{ missing ? 'файл отсутствует' : 'файл выбран' }}</span>
      <button type="button" class="btn-outlined btn-sm" @click="picking = !picking">{{ content.fileId ? 'Заменить' : 'Выбрать файл' }}</button>
      <button v-if="content.fileId" type="button" class="btn-text btn-sm" @click="patch({ fileId: '' })">Убрать файл</button>
    </div>
    <FilePicker v-if="picking" @pick="chooseFile" />
  </div>
</template>
