// Генерирует app/utils/icons.generated.ts из пака Material Symbols (Rounded):
// в бандл попадают только иконки из карты ниже. Запуск: npm run icons
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const pack = JSON.parse(readFileSync(require.resolve('@iconify-json/material-symbols/icons.json'), 'utf8'))

// Наше имя → имя символа (https://fonts.google.com/icons)
const ICONS = {
  add: 'add', grip: 'drag-indicator', move: 'open-with', duplicate: 'content-copy', edit: 'edit',
  grid: 'grid-view', fullscreen: 'fullscreen', restore: 'fullscreen-exit', history: 'history',
  visibility: 'visibility', visibility_off: 'visibility-off', checklist: 'checklist', restart: 'restart-alt',
  check: 'check', undo: 'undo', send: 'send', pending: 'schedule', crop: 'crop', back: 'arrow-back',
  close: 'close', menu: 'menu', more: 'more-vert', people: 'group', erase: 'ink-eraser',
  homework: 'assignment-turned-in', settings: 'settings', bold: 'format-bold', italic: 'format-italic',
  underline: 'format-underlined', strike: 'format-strikethrough', left: 'format-align-left',
  center: 'format-align-center', right: 'format-align-right', justify: 'format-align-justify',
  heading: 'format-h2', subtitle: 'format-h3', bullet: 'format-list-bulleted', numbered: 'format-list-numbered',
  quote: 'format-quote', link: 'link', image: 'image', attach: 'attach-file', table: 'table',
  row_add: 'table-rows', column_add: 'view-column', row_delete: 'variable-remove', column_delete: 'variable-remove',
  delete: 'delete', palette: 'palette', dark: 'dark-mode', light: 'light-mode', zoom: 'zoom-in',
  school: 'school', logout: 'logout', contrast: 'contrast', book: 'menu-book', site: 'auto-stories',
  upload: 'upload', open: 'open-in-new', expand: 'expand-more', collapse: 'expand-less', print: 'print', chevron: 'chevron-right', person: 'person', toc: 'toc', search: 'search', stats: 'library-add-check', comment: 'chat', download: 'download',
}

const body = (name) => {
  for (const key of [`${name}-rounded`, name]) {
    if (pack.icons[key]) return pack.icons[key].body
    const alias = pack.aliases?.[key]
    if (alias) return pack.icons[alias.parent]?.body
  }
  throw new Error(`Нет иконки ${name}`)
}

const entries = Object.entries(ICONS).map(([ours, symbol]) => `  ${JSON.stringify(ours)}: ${JSON.stringify(body(symbol))},`)
writeFileSync(
  new URL('../app/utils/icons.generated.ts', import.meta.url),
  `// Сгенерировано scripts/build-icons.mjs из @iconify-json/material-symbols (Apache 2.0). Не редактировать вручную.\nexport const ICONS: Record<string, string> = {\n${entries.join('\n')}\n}\n`,
)
console.log(`icons: ${entries.length}`)
