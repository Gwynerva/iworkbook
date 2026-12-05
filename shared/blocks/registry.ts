// Реестр типов блоков. Чтобы добавить новый тип блока, нужно: добавить его содержимое в ContentMap
// (types.ts), описать определение здесь и зарегистрировать компоненты в app/blocks/registry.ts.
// Всё остальное (сохранение, сравнение, нумерация, копии учеников, импорт/экспорт) работает от реестра.
import { EXERCISE_TYPES, exerciseModule, type ExerciseType } from '../exercises/index'
import { asLines as lines, asString as str, docText, htmlText } from '../text'
import type { Block, BlockType, ContentMap, ExerciseBase } from './types'

export type BlockGroup = 'section' | 'material' | 'exercise'

export interface BlockDefinition<T extends BlockType = BlockType> {
  type: T
  /** Название типа в списках и подписях */
  label: string
  /** Заголовок нового блока */
  defaultTitle: string
  /** section — структура, material — теория и ссылки (номер «Т»), exercise — упражнения (номер «У») */
  group: BlockGroup
  /** Содержимое нового пустого блока */
  defaults(): ContentMap[T]
  /**
   * Канонический вид содержимого: только свои поля, верные типы, пустые необязательные поля убраны.
   * Единственное место, где проверяется форма содержимого; должна быть идемпотентной.
   */
  normalize(raw: Record<string, unknown>): ContentMap[T]
  /** Видимый текст содержимого для поиска по тетради; правильных ответов в нём нет */
  text(content: ContentMap[T]): string
  /** Упражнение без ключа ответов: его проверяет учитель */
  manual?: boolean
  /** В поля упражнения печатают текст: ответы уходят на сервер после паузы в наборе, а не сразу */
  typing?: boolean
  /** Слово в строке результата: «верно 3 из 5» */
  scoreWord?: string
  /** Загруженные файлы, на которые ссылается содержимое */
  fileIds(content: ContentMap[T]): string[]
  /** То же содержимое с переименованными файлами (импорт тетради) */
  mapFiles(content: ContentMap[T], map: (id: string) => string): ContentMap[T]
}

const noFiles = { fileIds: () => [] as string[], mapFiles: <C>(content: C) => content }

function define<T extends BlockType>(def: BlockDefinition<T>) {
  return def
}

// ---------- структура и материалы ----------

const section = define<'section'>({
  type: 'section',
  label: 'Раздел',
  defaultTitle: 'Новый раздел',
  group: 'section',
  defaults: () => ({ level: 1 }),
  normalize: (raw) => ({ level: Math.min(3, Math.max(1, Math.trunc(Number(raw.level)) || 1)) }),
  text: () => '',
  ...noFiles,
})

/** Ссылки на загруженные файлы внутри HTML теории: src="/files/<id>" */
const FILE_URL = /(["'(])\/files\/([\w-]+)/g

const theory = define<'theory'>({
  type: 'theory',
  label: 'Теория',
  defaultTitle: '',
  group: 'material',
  defaults: () => ({ html: '' }),
  normalize: (raw) => ({ html: str(raw.html) }),
  text: (c) => htmlText(c.html),
  fileIds: (c) => [...new Set([...c.html.matchAll(FILE_URL)].map((m) => m[2]!))],
  mapFiles: (c, map) => ({ html: c.html.replace(FILE_URL, (_, open: string, id: string) => `${open}/files/${map(id)}`) }),
})

const link = define<'link'>({
  type: 'link',
  label: 'Ссылка или файл',
  defaultTitle: '',
  group: 'material',
  defaults: () => ({ url: '', fileId: '', label: '' }),
  normalize: (raw) => ({ url: str(raw.url).trim(), fileId: str(raw.fileId), label: str(raw.label) }),
  text: (c) => [c.label, c.url].filter(Boolean).join(' '),
  fileIds: (c) => (c.fileId ? [c.fileId] : []),
  mapFiles: (c, map) => (c.fileId ? { ...c, fileId: map(c.fileId) } : c),
})

// ---------- упражнения ----------
// Определение блока-упражнения целиком выводится из модуля упражнения (shared/exercises)

function base(raw: Record<string, unknown>): ExerciseBase {
  const c: ExerciseBase = { text: lines(raw.text) }
  for (const field of ['instruction', 'sample'] as const) {
    const value = lines(raw[field])
    if (value.trim()) c[field] = value
  }
  return c
}

function exercise<T extends ExerciseType>(type: T): BlockDefinition<T> {
  const module = exerciseModule(type)
  return {
    type,
    label: module.label,
    defaultTitle: module.defaultTitle,
    group: 'exercise',
    defaults: () => (module.defaults ? module.defaults() : { text: '' }) as ContentMap[T],
    normalize: (raw) => (module.normalize ? module.normalize(base(raw), raw) : base(raw)) as ContentMap[T],
    text: (c) => [c.sample, c.instruction, docText(module.parse(c).doc)].filter(Boolean).join(' '),
    manual: module.unchecked,
    typing: module.typing,
    scoreWord: module.scoreWord,
    fileIds: (c) => module.fileIds?.(c) ?? [],
    mapFiles: (c, map) => (module.mapFiles ? (module.mapFiles(c, map) as ContentMap[T]) : c),
  }
}

const definitions = {
  section,
  theory,
  link,
  ...(Object.fromEntries(EXERCISE_TYPES.map((type) => [type, exercise(type)])) as { [T in ExerciseType]: BlockDefinition<T> }),
} satisfies { [T in BlockType]: BlockDefinition<T> }

/** Все типы блоков в порядке показа в списке «добавить блок» */
export const BLOCK_TYPES: BlockType[] = ['section', 'theory', 'link', ...EXERCISE_TYPES]

export const BLOCK_LABELS = Object.fromEntries(BLOCK_TYPES.map((t) => [t, definitions[t].label])) as Record<BlockType, string>

/** Заголовок блока для подписей: свой или название типа */
export function blockTitle(block: { title?: string; type: BlockType }): string {
  return block.title || BLOCK_LABELS[block.type]
}

export function isBlockType(type: unknown): type is BlockType {
  return typeof type === 'string' && Object.hasOwn(definitions, type)
}

export function blockDefinition<T extends BlockType>(type: T): BlockDefinition<T> {
  return definitions[type] as unknown as BlockDefinition<T>
}

/** Буква в номере блока: «Т» — теория и ссылки, «У» — упражнения. У разделов буквы нет */
export function codeLetter(type: BlockType): string {
  const group = definitions[type].group
  return group === 'material' ? 'Т' : group === 'exercise' ? 'У' : ''
}

export function createBlock<T extends BlockType>(type: T, id: string): Block<T> {
  const def = blockDefinition(type)
  return { id, type, title: def.defaultTitle, content: def.defaults() }
}

/** Глубина раздела (1–3); у остальных блоков — 0 */
export function sectionLevel(block: { type: string; content?: unknown; level?: number }): number {
  if (block.type !== 'section') return 0
  const level = block.level ?? (block.content as { level?: number } | undefined)?.level
  return Math.min(3, Math.max(1, Math.trunc(Number(level)) || 1))
}
