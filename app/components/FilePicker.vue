<script setup lang="ts">
const props = defineProps<{ imagesOnly?: boolean }>()
const emit = defineEmits<{ pick: [file: StoredFile] }>()

const uploading = ref(false)
const { upload: send } = useApi()

async function upload(e: Event) {
  uploading.value = true
  await send(e, { image: props.imagesOnly }, (saved) => emit('pick', saved))
  uploading.value = false
}
</script>

<template>
  <div class="rounded-md border border-outline-variant bg-surface-container-low p-3">
    <div class="flex items-center justify-between gap-3">
      <span class="text-body-medium text-on-surface-variant">Загрузить файл с устройства</span>
      <label class="btn-tonal shrink-0 cursor-pointer has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary" :class="{ 'pointer-events-none opacity-60': uploading }">
        <UiSpinner v-if="uploading" size="sm" class="[--md-primary:currentColor]" />Загрузить
        <input type="file" :disabled="uploading" class="sr-only" :accept="imagesOnly ? 'image/*' : undefined" @change="upload" />
      </label>
    </div>
  </div>
</template>
