<script setup lang="ts">
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { createDocument, type Editor } from '@tiptap/core'
import { writingExtensions } from '~/utils/writingEditor'

const props = defineProps<{ modelValue: string; label: string; externalToolbar?: boolean; autofocus?: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [html: string]; ready: [editor: Editor] }>()
const editor = useEditor({
  extensions: writingExtensions, content: props.modelValue,
  autofocus: props.autofocus ? 'end' : false,
  editorProps: { attributes: { class: 'rich min-h-14 rounded-sm p-2 outline-none', role: 'textbox', 'aria-multiline': 'true', 'aria-label': props.label } },
  onCreate: ({ editor }) => emit('ready', editor),
  onUpdate: ({ editor }) => emit('update:modelValue', editor.getHTML()),
})
watch(() => props.modelValue, html => {
  const field = editor.value
  if (!field || html === field.getHTML()) return
  // Сервер может вернуть ту же разметку с другими пробелами в атрибутах.
  const doc = createDocument(html, field.schema)
  if (!doc.eq(field.state.doc)) field.commands.setContent(doc, { emitUpdate: false })
})
</script>
<template>
  <div class="min-w-0 rounded-md border border-outline-variant bg-surface focus-within:border-primary">
    <WritingToolbar v-if="!externalToolbar" :editor="editor" />
    <EditorContent :editor="editor" />
  </div>
</template>
