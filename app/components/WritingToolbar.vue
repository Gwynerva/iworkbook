<script setup lang="ts">
import type { Editor } from '@tiptap/core'
const props = defineProps<{ editor?: Editor }>()
const { prompt } = useDialogs()
async function link() {
  const editor = props.editor
  if (!editor) return
  const href = await prompt({ title: 'Ссылка', label: 'Адрес', value: editor.getAttributes('link').href || '' })
  if (href === null || editor.isDestroyed) return
  const chain = editor.chain().focus().extendMarkRange('link')
  if (href.trim()) chain.setLink({ href: href.trim() }).run()
  else chain.unsetLink().run()
}
const tools = [
  ['Полужирный','bold',(e: Editor) => e.chain().focus().toggleBold().run()],
  ['Курсив','italic',(e: Editor) => e.chain().focus().toggleItalic().run()],
  ['Подчёркивание','underline',(e: Editor) => e.chain().focus().toggleUnderline().run()],
  ['Зачёркивание','strike',(e: Editor) => e.chain().focus().toggleStrike().run()],
  ['Заголовок','heading',(e: Editor) => e.chain().focus().toggleHeading({level:2}).run()],
  ['Подзаголовок','subtitle',(e: Editor) => e.chain().focus().toggleHeading({level:3}).run()],
  ['Маркированный список','bullet',(e: Editor) => e.chain().focus().toggleBulletList().run()],
  ['Нумерованный список','numbered',(e: Editor) => e.chain().focus().toggleOrderedList().run()],
  ['Цитата','quote',(e: Editor) => e.chain().focus().toggleBlockquote().run()],
  ['Ссылка','link',link],
  ['Отменить','undo',(e: Editor) => e.chain().focus().undo().run()],
  ['Повторить','undo',(e: Editor) => e.chain().focus().redo().run()],
] as const
const alignments = { left:'По левому краю', center:'По центру', right:'По правому краю', justify:'По ширине' }
</script>
<template>
  <div class="flex flex-wrap gap-0.5 rounded-sm bg-surface-container p-1 print:hidden" role="group" aria-label="Оформление текста">
    <button v-for="[label,icon,run] in tools" :key="label" type="button" class="row-control" :disabled="!editor" :aria-label="label" :title="label" @mousedown.prevent @click="editor && run(editor)">
      <MaterialIcon :name="icon" :class="{ '-scale-x-100': label === 'Повторить' }" />
    </button>
    <TextColorTools :editor="editor" />
    <button v-for="(label,align) in alignments" :key="align" type="button" class="row-control" :disabled="!editor" :aria-label="label" :title="label" @mousedown.prevent @click="editor?.chain().focus().setTextAlign(align).run()"><MaterialIcon :name="align" /></button>
  </div>
</template>
