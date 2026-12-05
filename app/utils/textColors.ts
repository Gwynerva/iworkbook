import { Mark } from '@tiptap/core'

export const colorTools = [
  { name: 'inkColor', property: 'color', label: 'Цвет текста' },
  { name: 'paperColor', property: 'background-color', label: 'Цвет фона текста' },
] as const

export const textColors = colorTools.map(({ name, property }) => Mark.create({
  name,
  addAttributes() { return { value: { default: null, rendered: false } } },
  parseHTML() {
    return [{ style: property, getAttrs: value => ({ value }) }]
  },
  renderHTML({ mark }) {
    return ['span', { style: property + ': ' + mark.attrs.value }, 0]
  },
}))
