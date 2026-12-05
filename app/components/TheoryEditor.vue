<script setup lang="ts">
import { EditorContent, useEditor } from '@tiptap/vue-3'
import { textColors } from '~/utils/textColors'
import StarterKit from '@tiptap/starter-kit'
import { TableKit } from '@tiptap/extension-table'
import TextAlign from '@tiptap/extension-text-align'
import {TheoryImage,selectedImageSize,setSelectedImageWidth} from '~/utils/theoryImage'

const model = defineModel<string>({ required: true })
const imageWidth=ref<number>(),imageInput=ref<number|string>(),imageMax=ref(1),editingImageWidth=ref(false),imageWidthDirty=ref(false)
function syncImage(){if(!editor.value)return;const size=selectedImageSize(editor.value);if(!size){editingImageWidth.value=false;imageWidthDirty.value=false}imageWidth.value=size?.width;imageMax.value=size?.max||1;if(!editingImageWidth.value)imageInput.value=size?.width}
function commitImageWidth(){if(!imageWidthDirty.value)return;if(editor.value)setSelectedImageWidth(editor.value,Number(imageInput.value));imageWidthDirty.value=false;syncImage();imageInput.value=imageWidth.value}
function blurImageWidth(){commitImageWidth();editingImageWidth.value=false;syncImage()}

// Редактор пересобирает HTML по-своему. Чтобы возврат к исходному тексту не считался правкой,
// в этом случае отдаётся исходная строка.
const original = model.value
let initialHtml: string | undefined
const editor = useEditor({
  content: model.value,
  extensions: [
    ...textColors,
    StarterKit.configure({ link: { openOnClick: false } }),
    TableKit.configure({ table: { resizable: false } }),
    TextAlign.configure({ types: ['heading', 'paragraph'] }),
    // Картинка внутри абзаца — её можно выравнивать вместе с абзацем
    TheoryImage.configure({ inline: true }),
  ],
  editorProps: { attributes: { class: 'rich min-h-24 outline-none' } },
  onCreate: ({ editor }) => { initialHtml = editor.getHTML() },
  onUpdate: ({ editor }) => { const html = editor.getHTML(); model.value = html === initialHtml ? original : html; syncImage() },
  onSelectionUpdate:()=>syncImage(),
  onTransaction:()=>syncImage(),
})

const picking = ref<'image' | 'file' | null>(null)

const { prompt } = useDialogs()
async function setLink() {
  const e = editor.value!
  const prev = e.getAttributes('link').href as string | undefined
  const url = await prompt({ title: 'Ссылка', text: 'Оставьте поле пустым, чтобы убрать ссылку.', label: 'Адрес', value: prev ?? 'https://', confirmLabel: 'Готово' })
  if (url === null) return
  if (!url.trim()) e.chain().focus().unsetLink().run()
  else e.chain().focus().extendMarkRange('link').setLink({ href: url.trim() }).run()
}

function insertFile(f: { url: string; name: string; mime: string }) {
  if (f.mime.startsWith('image/')) editor.value?.chain().focus().insertContent({
    type: 'paragraph',
    attrs: { textAlign: 'center' },
    content: [{ type: 'image', attrs: { src: f.url, alt: f.name } }],
  }).run()
  else editor.value?.chain().focus().insertContent({ type: 'text', text: f.name, marks: [{ type: 'link', attrs: { href: f.url, target: '_blank', rel: 'noopener noreferrer' } }] }).run()
  picking.value = null
}
const ALIGN = [
  { value: 'left', title: 'По левому краю' }, { value: 'center', title: 'По центру' },
  { value: 'right', title: 'По правому краю' }, { value: 'justify', title: 'По ширине' },
] as const

const inTable = computed(() => editor.value?.isActive('table'))

onBeforeUnmount(() => editor.value?.destroy())
</script>

<template>
  <div v-if="editor" class="rounded-md border border-outline focus-within:border-primary" @image-layout="syncImage">
    <div class="flex flex-wrap items-center gap-0.5 rounded-t-md border-b border-outline-variant bg-surface-container-low p-1 text-body-medium text-on-surface-variant">
      <button type="button" class="tool-button font-bold" :class="{ on: editor.isActive('bold') }" @click="editor.chain().focus().toggleBold().run()" title="Полужирный" aria-label="Полужирный"><MaterialIcon name="bold" /></button>
      <button type="button" class="tool-button italic" :class="{ on: editor.isActive('italic') }" @click="editor.chain().focus().toggleItalic().run()" title="Курсив" aria-label="Курсив"><MaterialIcon name="italic" /></button>
      <button type="button" class="tool-button underline" :class="{ on: editor.isActive('underline') }" @click="editor.chain().focus().toggleUnderline().run()" title="Подчёркнутый" aria-label="Подчёркнутый"><MaterialIcon name="underline" /></button>
      <button type="button" class="tool-button line-through" :class="{ on: editor.isActive('strike') }" @click="editor.chain().focus().toggleStrike().run()" title="Зачёркнутый" aria-label="Зачёркнутый"><MaterialIcon name="strike" /></button>
      <TextColorTools :editor="editor" />
      <span class="mx-1 h-6 w-px bg-outline-variant" />
      <label v-if="imageWidth!==undefined" class="flex min-w-0 max-w-full flex-wrap items-center gap-2 px-2 text-label-medium text-on-surface-variant">Ширина, px <input v-model="imageInput" type="number" class="input-sm !w-24" :min="Math.min(32,imageMax)" :max="imageMax" step="1" aria-label="Ширина изображения, px" @focus="editingImageWidth=true;imageWidthDirty=false" @input="imageWidthDirty=true" @blur="blurImageWidth" @change="commitImageWidth" @keydown.enter.prevent="commitImageWidth" @keydown.esc.stop="imageInput=imageWidth;imageWidthDirty=false"/></label>
      <button
        v-for="a in ALIGN"
        :key="a.value"
        type="button"
        class="tool-button"
        :class="{ on: editor.isActive({ textAlign: a.value }) }"
        :title="a.title" :aria-label="a.title"
        @click="editor.chain().focus().setTextAlign(a.value).run()"
      >
        <MaterialIcon :name="a.value" />
      </button>
      <span class="mx-1 h-6 w-px bg-outline-variant" />
      <button type="button" class="tool-button" :class="{ on: editor.isActive('heading', { level: 2 }) }" @click="editor.chain().focus().toggleHeading({ level: 2 }).run()" title="Заголовок" aria-label="Заголовок"><MaterialIcon name="heading" /></button>
      <button type="button" class="tool-button" :class="{ on: editor.isActive('heading', { level: 3 }) }" @click="editor.chain().focus().toggleHeading({ level: 3 }).run()" title="Подзаголовок" aria-label="Подзаголовок"><MaterialIcon name="subtitle" /></button>
      <button type="button" class="tool-button" :class="{ on: editor.isActive('bulletList') }" @click="editor.chain().focus().toggleBulletList().run()" title="Маркированный список" aria-label="Маркированный список"><MaterialIcon name="bullet" /></button>
      <button type="button" class="tool-button" :class="{ on: editor.isActive('orderedList') }" @click="editor.chain().focus().toggleOrderedList().run()" title="Нумерованный список" aria-label="Нумерованный список"><MaterialIcon name="numbered" /></button>
      <button type="button" class="tool-button" :class="{ on: editor.isActive('blockquote') }" @click="editor.chain().focus().toggleBlockquote().run()" title="Цитата" aria-label="Цитата"><MaterialIcon name="quote" /></button>
      <button type="button" class="tool-button" :class="{ on: editor.isActive('link') }" @click="setLink" title="Ссылка" aria-label="Ссылка"><MaterialIcon name="link" /></button>
      <button type="button" class="tool-button" title="Вставить изображение" aria-label="Вставить изображение" @click="picking = picking === 'image' ? null : 'image'"><MaterialIcon name="image" /></button>
      <button type="button" class="tool-button" title="Прикрепить файл" aria-label="Прикрепить файл" @click="picking = picking === 'file' ? null : 'file'"><MaterialIcon name="attach" /></button>
      <span class="mx-1 h-6 w-px bg-outline-variant" />
      <button
        v-if="!inTable"
        type="button"
        class="tool-button"
        @click="editor.chain().focus().insertTable({ rows: 3, cols: 2, withHeaderRow: true }).run()"
       title="Вставить таблицу" aria-label="Вставить таблицу"><MaterialIcon name="table" /></button>
      <template v-else>
        <button type="button" class="tool-button" @click="editor.chain().focus().addRowAfter().run()" title="Добавить строку" aria-label="Добавить строку"><MaterialIcon name="row_add" /></button>
        <button type="button" class="tool-button" @click="editor.chain().focus().addColumnAfter().run()" title="Добавить столбец" aria-label="Добавить столбец"><MaterialIcon name="column_add" /></button>
        <button type="button" class="tool-button" @click="editor.chain().focus().deleteRow().run()" title="Удалить строку" aria-label="Удалить строку"><MaterialIcon name="row_delete" /></button>
        <button type="button" class="tool-button" @click="editor.chain().focus().deleteColumn().run()" title="Удалить столбец" aria-label="Удалить столбец"><MaterialIcon name="column_delete" /></button>
        <button type="button" class="tool-button !text-error" @click="editor.chain().focus().deleteTable().run()" title="Удалить таблицу" aria-label="Удалить таблицу"><MaterialIcon name="delete" /></button>
      </template>
    </div>
    <div v-if="picking" class="border-b border-outline-variant p-3">
      <Suspense>
        <FilePicker :images-only="picking === 'image'" @pick="insertFile" />
        <template #fallback><div class="grid place-items-center py-2"><UiSpinner /></div></template>
      </Suspense>
    </div>
    <EditorContent :editor="editor" class="p-3" />
  </div>
</template>
