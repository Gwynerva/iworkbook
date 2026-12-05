// Генерирует схемы Material Design 3 для каждого акцентного цвета палитры:
//   app/assets/css/accents.generated.css — роли --md-* под :root[data-accent="…"] (светлая и тёмная тема)
//   shared/accents.generated.ts          — список акцентов для попапа настроек и boot-скрипта
// Схема — вариант Fidelity, как у исходного индиго. Tertiary строится из того же оттенка,
// чтобы акцент на сайте был один. Запуск: npm run accents
import { writeFileSync } from 'node:fs'
import {
  DynamicScheme, Hct, MaterialDynamicColors, SchemeFidelity, TonalPalette, argbFromHex, hexFromArgb,
} from '@material/material-color-utilities'

// Откровенно красного, зелёного и жёлтого нет: этими цветами размечена проверка ответов
// (неверно / верно / не указано) и ошибки, акцент не должен с ними путаться. Приглушённые соседние тона —
// шалфей, оливковый, коричневый, терракота — разрешены: с яркими цветами проверки их не спутать.
// Порядок — три ряда по пять в попапе: синие, природные, пурпурные.
export const ACCENTS = [
  { id: 'indigo', label: 'Индиго', seed: '#4f46e5' },
  { id: 'blue', label: 'Синий', seed: '#2563eb' },
  { id: 'sky', label: 'Голубой', seed: '#0284c7' },
  { id: 'cyan', label: 'Бирюзовый', seed: '#0891b2' },
  { id: 'teal', label: 'Морская волна', seed: '#3f7a80' },
  { id: 'sage', label: 'Шалфей', seed: '#5b7f6e' },
  { id: 'olive', label: 'Оливковый', seed: '#6b7a2a' },
  { id: 'brown', label: 'Кофейный', seed: '#6b4a35' },
  { id: 'terracotta', label: 'Терракота', seed: '#b5653e' },
  { id: 'slate', label: 'Графитовый', seed: '#475569' },
  { id: 'mauve', label: 'Лиловый', seed: '#8e5a7a' },
  { id: 'pink', label: 'Розовый', seed: '#d946a8' },
  { id: 'fuchsia', label: 'Фуксия', seed: '#c026d3' },
  { id: 'purple', label: 'Пурпурный', seed: '#9333ea' },
  { id: 'violet', label: 'Фиолетовый', seed: '#7c3aed' },
]

// Роль CSS → цвет MaterialDynamicColors
const ROLES = {
  'primary': 'primary', 'on-primary': 'onPrimary',
  'primary-container': 'primaryContainer', 'on-primary-container': 'onPrimaryContainer',
  'secondary': 'secondary', 'on-secondary': 'onSecondary',
  'secondary-container': 'secondaryContainer', 'on-secondary-container': 'onSecondaryContainer',
  'tertiary': 'tertiary', 'on-tertiary': 'onTertiary',
  'tertiary-container': 'tertiaryContainer', 'on-tertiary-container': 'onTertiaryContainer',
  'surface': 'surface', 'on-surface': 'onSurface',
  'surface-variant': 'surfaceVariant', 'on-surface-variant': 'onSurfaceVariant',
  'surface-container-lowest': 'surfaceContainerLowest', 'surface-container-low': 'surfaceContainerLow',
  'surface-container': 'surfaceContainer', 'surface-container-high': 'surfaceContainerHigh',
  'surface-container-highest': 'surfaceContainerHighest', 'surface-dim': 'surfaceDim',
  'outline': 'outline', 'outline-variant': 'outlineVariant',
  'inverse-surface': 'inverseSurface', 'inverse-on-surface': 'inverseOnSurface', 'inverse-primary': 'inversePrimary',
}

export function scheme(seed, isDark) {
  const source = Hct.fromInt(argbFromHex(seed))
  const base = new SchemeFidelity(source, isDark, 0)
  const single = new DynamicScheme({
    sourceColorArgb: argbFromHex(seed), variant: base.variant, contrastLevel: 0, isDark,
    primaryPalette: base.primaryPalette, secondaryPalette: base.secondaryPalette,
    tertiaryPalette: base.primaryPalette, // тот же оттенок вместо «соседнего» цвета
    neutralPalette: base.neutralPalette, neutralVariantPalette: base.neutralVariantPalette,
  })
  const roles = Object.fromEntries(Object.entries(ROLES).map(([role, key]) => [role, hexFromArgb(MaterialDynamicColors[key].getArgb(single))]))
  // Контейнеры — мягкие тона (90 / 30), как в исходной схеме сайта: ими залиты выбранные пункты,
  // поля упражнений и метки, насыщенная заливка там мешала бы читать.
  const tone = (palette, light, dark) => hexFromArgb(palette.tone(isDark ? dark : light))
  roles['secondary-container'] = tone(base.secondaryPalette, 90, 30)
  roles['on-secondary-container'] = tone(base.secondaryPalette, 30, 90)
  roles['tertiary-container'] = tone(base.primaryPalette, 90, 30)
  roles['on-tertiary-container'] = tone(base.primaryPalette, 30, 90)
  return roles
}

// Цвета учеников: не акцент, а различение учеников между собой (имя, рамка панели, аватар).
// 16 оттенков равномерно по кругу HCT, насыщенно; тон 40 — для светлой темы, 80 — для тёмной:
// так имя читается на фоне в обеих темах при любом выбранном акценте.
export const STUDENT_COLORS = [
  { id: 'red', label: 'Красный', hue: 20 },
  { id: 'coral', label: 'Коралловый', hue: 42 },
  { id: 'orange', label: 'Оранжевый', hue: 62 },
  { id: 'amber', label: 'Янтарный', hue: 80 },
  { id: 'mustard', label: 'Горчичный', hue: 100 },
  { id: 'olive', label: 'Оливковый', hue: 122 },
  { id: 'green', label: 'Зелёный', hue: 142 },
  { id: 'emerald', label: 'Изумрудный', hue: 162 },
  { id: 'teal', label: 'Бирюзовый', hue: 185 },
  { id: 'cyan', label: 'Голубой', hue: 210 },
  { id: 'sky', label: 'Небесный', hue: 235 },
  { id: 'blue', label: 'Синий', hue: 260 },
  { id: 'indigo', label: 'Индиго', hue: 280 },
  { id: 'violet', label: 'Фиолетовый', hue: 300 },
  { id: 'magenta', label: 'Пурпурный', hue: 325 },
  { id: 'pink', label: 'Розовый', hue: 350 },
]
export function studentTones(hue) {
  const palette = TonalPalette.fromHueAndChroma(hue, 64)
  return { light: hexFromArgb(palette.tone(40)), dark: hexFromArgb(palette.tone(80)), swatch: hexFromArgb(palette.tone(55)) }
}

export function build() {
  const css = ['/* Сгенерировано scripts/build-accents.mjs (npm run accents). Не редактировать вручную. */', '@layer base {']
  const list = []
  for (const accent of ACCENTS) {
    const light = scheme(accent.seed, false), dark = scheme(accent.seed, true)
    const vars = (roles) => Object.entries(roles).map(([role, hex]) => `--md-${role}:${hex};`).join(' ')
    css.push(`  :root[data-accent="${accent.id}"] { ${vars(light)} }`)
    css.push(`  :root.dark[data-accent="${accent.id}"] { ${vars(dark)} }`)
    list.push({ id: accent.id, label: accent.label, swatch: accent.seed, bootLight: light.surface, bootDark: dark.surface, bootPrimaryLight: light.primary, bootPrimaryDark: dark.primary })
  }
  css.push('}', '')
  const ts = `// Сгенерировано scripts/build-accents.mjs (npm run accents). Не редактировать вручную.
export const ACCENTS = ${JSON.stringify(list, null, 2)} as const
export type AccentId = (typeof ACCENTS)[number]['id']
export const ACCENT_IDS: readonly string[] = ACCENTS.map((a) => a.id)
`
  const students = STUDENT_COLORS.map((c) => ({ id: c.id, label: c.label, hue: c.hue, ...studentTones(c.hue) }))
  const studentTs = `// Сгенерировано scripts/build-accents.mjs (npm run accents). Не редактировать вручную.
// Цвета учеников: light — имя и рамка в светлой теме, dark — в тёмной, swatch — образец в меню выбора.
export const STUDENT_COLORS = ${JSON.stringify(students, null, 2)} as const
export type StudentColorId = (typeof STUDENT_COLORS)[number]['id']
export const STUDENT_COLOR_IDS: readonly string[] = STUDENT_COLORS.map((c) => c.id)
`
  return { css: css.join('\n'), ts, studentTs }
}

if (import.meta.url === new URL(`file:///${process.argv[1].replaceAll('\\', '/')}`).href || process.argv[1]?.endsWith('build-accents.mjs')) {
  const { css, ts, studentTs } = build()
  writeFileSync(new URL('../app/assets/css/accents.generated.css', import.meta.url), css)
  writeFileSync(new URL('../shared/accents.generated.ts', import.meta.url), ts)
  writeFileSync(new URL('../shared/studentColors.generated.ts', import.meta.url), studentTs)
  for (const a of ACCENTS) console.log(a.id.padEnd(8), 'hue', Math.round(Hct.fromInt(argbFromHex(a.seed)).hue), scheme(a.seed, false).primary, scheme(a.seed, true).primary)
  console.log(`accents: ${ACCENTS.length}`)
}
