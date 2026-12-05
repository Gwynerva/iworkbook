import { textColors } from './textColors'
import StarterKit from '@tiptap/starter-kit'
import TextAlign from '@tiptap/extension-text-align'
import { generateHTML, generateJSON } from '@tiptap/core'

export const writingExtensions = [
  ...textColors,
  StarterKit.configure({
    heading: { levels: [2, 3] }, link: { openOnClick: false, HTMLAttributes: { target: null, rel: null, class: null } },
    code: false, codeBlock: false, horizontalRule: false, trailingNode: false,
  }),
  TextAlign.configure({ types: ['paragraph', 'heading'] }),
]

// Read-only previews also pass through the editor schema, including unsaved local drafts.
export function writingPreview(html: string) {
  return html ? generateHTML(generateJSON(html, writingExtensions), writingExtensions) : ''
}
