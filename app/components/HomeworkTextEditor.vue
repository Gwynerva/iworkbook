<script setup lang="ts">
import StarterKit from '@tiptap/starter-kit'
import { EditorContent, useEditor } from '@tiptap/vue-3'
import type { JSONContent } from '@tiptap/core'
import type { HomeworkLink } from '#shared/types'
import { homeworkLinks, homeworkUrl } from '#shared/homeworkLinks'

const props = defineProps<{ text: string; links: HomeworkLink[] }>()
const emit = defineEmits<{ change: [text: string, links: HomeworkLink[]] }>()
const { prompt, notify } = useDialogs()
const content: JSONContent[] = []
function append(text: string, href?: string) {
  for (const [i, part] of text.split('\n').entries()) {
    if (i) content.push({ type: 'hardBreak' })
    if (part) content.push({ type: 'text', text: part, marks: href ? [{ type: 'link', attrs: { href } }] : [] })
  }
}
let offset = 0
for (const link of homeworkLinks(props.links, props.text) ?? []) {
  append(props.text.slice(offset, link.from))
  append(props.text.slice(link.from, link.to), link.href)
  offset = link.to
}
append(props.text.slice(offset))
const editor = useEditor({
  extensions: [StarterKit.configure({
    blockquote: false, bold: false, bulletList: false, code: false, codeBlock: false, heading: false,
    horizontalRule: false, italic: false, listItem: false, listKeymap: false, orderedList: false,
    strike: false, underline: false, trailingNode: false,
    link: { openOnClick: false, autolink: false, linkOnPaste: false, isAllowedUri: url => !!homeworkUrl(url) },
  })],
  content: { type: 'doc', content: [{ type: 'paragraph', content }] },
  autofocus: 'end',
  editorProps: { attributes: { class: 'input-area rich', role: 'textbox', 'aria-label': 'Что сделать', 'aria-multiline': 'true' } },
  onUpdate: ({ editor }) => {
    let text = ''
    const links: HomeworkLink[] = []
    editor.state.doc.forEach((paragraph, _, index) => {
      if (index) text += '\n'
      paragraph.forEach(node => {
        const from = text.length
        text += node.isText ? node.text : '\n'
        const href = homeworkUrl(node.marks.find(mark => mark.type.name === 'link')?.attrs.href)
        if (href) links.push({ from, to: text.length, href })
      })
    })
    emit('change', text, links)
  },
})
async function link() {
  const field = editor.value
  if (!field) return
  if (field.state.selection.empty && !field.isActive('link')) {
    notify('Выделите слово или фразу для ссылки')
    return
  }
  const value = await prompt({ title: 'Ссылка', label: 'Адрес', text: 'Чтобы убрать ссылку, очистите адрес.', value: field.getAttributes('link').href || '', maxlength: 2048 })
  if (value === null || field.isDestroyed) return
  const chain = field.chain().focus().extendMarkRange('link')
  if (!value) chain.unsetLink().run()
  else {
    const href = homeworkUrl(value)
    if (href) chain.setLink({ href }).run()
    else notify('Введите адрес HTTP или HTTPS', { error: true })
  }
}
</script>
<template>
  <div>
    <div class="flex items-center justify-between"><span class="field-label">Что сделать</span><button type="button" class="btn-text btn-sm" @mousedown.prevent @click="link"><MaterialIcon name="link" />Ссылка</button></div>
    <EditorContent :editor="editor" />
  </div>
</template>
