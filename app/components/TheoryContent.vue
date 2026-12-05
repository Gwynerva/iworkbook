<script setup lang="ts">
// Текст с оформлением (теория, текстовые поля упражнений), по которому можно водить маркером.
// Каждый текстовый узел оборачивается в элемент data-m с его позицией в размечаемом тексте блока;
// пометки закрашиваются внутри этих элементов на месте, без пересборки всего содержимого.
import { highlightPieces } from '#shared/annotations'
import type { HighlightRange } from '#shared/types'

const props = defineProps<{ html: string; offset?: number; as?: 'div' | 'span'; highlights?: HighlightRange[]; highlighter?: string | null }>()
const emit = defineEmits<{ highlight: [from: number, to: number, color: string | null] }>()
const content = ref<HTMLElement>()
const rendered = ref('')
const failedImages = new Set<string>()
function imageError(e: Event) {
  const img = e.target as HTMLImageElement
  if (img.tagName !== 'IMG') return
  failedImages.add(img.getAttribute('src') || '')
  render()
}
function render() {
  const template = document.createElement('template')
  template.innerHTML = props.html
  const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)
  let offset = props.offset ?? 0
  for (const text of nodes) {
    const span = document.createElement('span')
    span.dataset.m = String(offset)
    span.textContent = text.data
    offset += text.data.length
    text.replaceWith(span)
  }
  for (const img of template.content.querySelectorAll('img')) {
    if (!failedImages.has(img.getAttribute('src') || '')) continue
    const warning = document.createElement('span')
    warning.className = 'inline-block rounded-md bg-warning-container px-4 py-3 text-body-medium text-on-warning-container'
    warning.textContent = 'Изображение недоступно. Попросите учителя загрузить его заново.'
    img.replaceWith(warning)
  }
  rendered.value = template.innerHTML
  nextTick(paint)
}
function paint() {
  for (const leaf of content.value?.querySelectorAll<HTMLElement>('[data-m]') ?? []) {
    paintLeaf(leaf, highlightPieces(props.highlights ?? [], Number(leaf.dataset.m), leaf.textContent?.length ?? 0))
  }
}
onMounted(render)
watch(() => `${props.offset ?? ''}|${props.html}`, render)
watch(() => JSON.stringify(props.highlights ?? []), paint)

const marker = useMarker(content, () => props.highlighter, () => props.highlights, (from, to, color) => emit('highlight', from, to, color))
</script>
<template><component :is="as || 'div'" ref="content" class="rich" :class="{ 'cursor-text touch-none': highlighter }" @error.capture="imageError" @click="marker.click" @pointerdown="marker.down" @pointermove="marker.move" @pointerup="marker.up" @pointercancel="marker.cancel" v-html="rendered" /></template>
