// Общая модель упражнений: во что разбирается разметка (Doc), как устроен модуль одного вида
// упражнения (ExerciseModule) и инструменты, которыми модули пользуются при разборе.
// Каждый вид упражнения — отдельный файл в этой папке; список видов собирает index.ts.
import type { ExerciseBase } from '../blocks/types'

export type Token =
  | { i: number; k: 'text'; text: string }
  | { i: number; k: 'space' }
  | { i: number; k: 'br' }
  /** options — варианты на выбор (в перемешанном порядке); нет — ученик печатает сам */
  | { i: number; k: 'gap'; key: string; size: number; options?: string[] }
  | { i: number; k: 'bracket'; key: string; parts: [string, string] }
  | { i: number; k: 'slot'; key: string }
  | { i: number; k: 'word'; key: string; text: string }

/** Упражнение в том виде, в каком его показывают: без правильных ответов */
export interface Doc {
  instruction?: string
  sample?: string
  initialHtml?: string
  rows?: import('../blocks/types').FillCell[][]
  tokens: Token[]
  /** Ключи интерактивных элементов по порядку */
  keys: string[]
  /** Выделение слов: из чего выбирает ученик (id вариантов, см. tools.ts) */
  tools?: string[]
  /** Знаки, которые ученик ставит в промежутки между словами: один — ставится щелчком, несколько — выбираются из меню */
  marks?: string[]
  /** Таблица: заголовки столбцов и карточки со словами (в перемешанном порядке) */
  columns?: string[]
  cards?: { key: string; text: string }[]
  /** Свободный ответ: условие и желаемый минимум слов */
  prompt?: string
  minWords?: number
  numbered?: boolean
  disabledSlots?: string[]
  /** Карточки и диктант: пары «лицевая сторона — оборот». В диктанте ученику приходит только front */
  pairs?: { key: string; front: string; back?: string }[]
  /** Соответствие: левый столбец (у каждого элемента свой ключ ответа) и перемешанный правый */
  match?: { left: MatchSide[]; right: MatchSide[] }
}

/** Элемент столбца в «Соответствии»: текст или картинка. id слева — ключ ответа, справа — значение ответа */
export interface MatchSide {
  id: string
  text?: string
  fileId?: string
}

/** Правильные ответы: ключ элемента → значение, понятное модулю упражнения */
export type ExerciseKey = Record<string, unknown>

export interface Parsed {
  doc: Doc
  key: ExerciseKey
  errors: string[]
}

export interface Score {
  /** Сколько всего нужно сделать (пропусков, скобок, запятых, отмеченных слов) */
  total: number
  correct: number
  /** Лишние/неверные ответы */
  wrong: number
  answered: number
}

/** Результат проверки одного поля: верно, не указано (пусто, но ответ нужен), неверно */
export type Verdict = 'ok' | 'empty' | 'bad'

/**
 * Один вид упражнения. Всё, что зависит от вида, описано здесь; общий код (проверка, подсчёт,
 * сохранение, поиск, печать) работает с любым модулем одинаково.
 */
export interface ExerciseModule<C extends ExerciseBase = ExerciseBase> {
  /** Название вида в списках и заголовок нового блока */
  label: string
  defaultTitle: string
  /** Свои поля содержимого сверх общих (text, instruction, sample) — в каноническом виде */
  normalize?(content: ExerciseBase, raw: Record<string, unknown>): C
  /** Разбор разметки: что показать и какие ответы правильные */
  parse(content: C): Parsed
  /** Допустимо ли такое значение ответа */
  validAnswer(value: unknown): boolean
  /** Верен ли ответ; по умолчанию — совпадение с ключом */
  correct?(expected: unknown, answer: unknown): boolean
  /** Значение ключа, которое показывают как правильный ответ; по умолчанию — сам ключ */
  expected?(entry: unknown): unknown
  /** Правильный ответ словами — для подсказки проверки */
  expectedText?(expected: unknown, doc: Doc): string | undefined
  /** Подсказка, когда в этом месте ничего делать не нужно: «знак не нужен» */
  nothingText?: string
  /** Правильного ответа нет: упражнение проверяет учитель */
  unchecked?: boolean
  /** Свой подсчёт результата — для упражнений без ключа ответов */
  score?(doc: Doc, answers: Record<string, unknown>): Score
  /** В поля печатают текст: ответы уходят на сервер после паузы в наборе */
  typing?: boolean
  /** Слово в строке результата: «верно 3 из 5» */
  scoreWord?: string
  /** Содержимое нового пустого блока, если одного text мало */
  defaults?(): C
  /** Загруженные файлы, на которые ссылается содержимое, и то же содержимое с переименованными файлами */
  fileIds?(content: C): string[]
  mapFiles?(content: C, map: (id: string) => string): C
}

export function defineExercise<C extends ExerciseBase = ExerciseBase>(module: ExerciseModule<C>) {
  return module
}

// ---------- разбор ----------

type NewToken = Token extends infer T ? (T extends Token ? Omit<T, 'i'> : never) : never

export class Builder {
  tokens: Token[] = []
  keys: string[] = []

  push(t: NewToken) {
    this.tokens.push({ ...t, i: this.tokens.length } as Token)
  }

  /** Обычный текст: разбивается на слова, пробелы и переносы строк */
  text(s: string, onRun?: (run: string) => void) {
    const parts = s.split(/(\r?\n|[ \t ]+)/)
    for (const p of parts) {
      if (!p) continue
      if (p === '\n' || p === '\r\n') this.push({ k: 'br' })
      else if (/^[ \t ]+$/.test(p)) {
        if (this.tokens.at(-1)?.k !== 'space') this.push({ k: 'space' })
      } else if (onRun) onRun(p)
      else this.push({ k: 'text', text: p })
    }
  }

  item(t: Extract<NewToken, { key: string }>) {
    this.keys.push(t.key)
    this.push(t)
  }

  doc(): Doc {
    return { tokens: this.tokens, keys: this.keys }
  }
}

// ---------- разметка слешами ----------
// Единственный управляющий символ разметки — «/». Буквальный слеш в тексте пишется как «\/».

const SLASH = String.fromCharCode(0xe000)
/** Прячет экранированные слеши, чтобы разбор их не видел */
export function protectSlashes(text: string) {
  return text.replaceAll('\\/', SLASH)
}
export function restoreSlashes(text: string) {
  return text.replaceAll(SLASH, '/')
}

/** Перемешивание, одинаковое при каждом разборе: порядок не должен подсказывать ответ */
export function shuffled<T>(items: T[], seedText: string): T[] {
  const out = [...items]
  let seed = [...seedText].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

export type SlashPart = { text: string } | { variants: string[] }

const VOWELS = new Set('аеёиоуыэюяaeiouy')
/** Из чего состоит отрезок: гласные, согласные или смесь; пустой, «ь», «ъ» и знаки подходят к любому */
function soundClass(segment: string): 'v' | 'c' | 'mixed' | undefined {
  const letters = [...segment.toLowerCase()].filter((c) => /\p{L}/u.test(c) && c !== 'ь' && c !== 'ъ')
  if (!letters.length) return undefined
  const vowels = letters.filter((c) => VOWELS.has(c)).length
  return vowels === letters.length ? 'v' : vowels ? 'mixed' : 'c'
}

/**
 * Слово со вставками между слешами: «уд/а/рить» — одна вставка, «пр/е/и/красный» — вставка с вариантами,
 * «м/о/л/о/ко» — две вставки. Варианты одной вставки однородны: все из гласных («е/и»), все из согласных
 * («н/нн») или все смешанные («тся/ться»). Отрезок другого рода — часть слова между двумя вставками.
 * Если так слово на вставки не делится, все отрезки считаются вариантами одной вставки.
 * Слеш без пары остаётся обычным текстом.
 */
export function splitSlashes(run: string): SlashPart[] {
  const s = run.split('/')
  const k = s.length - 1
  if (k < 2) return [{ text: run }]
  const inner = s.slice(1, k)
  // Группы вариантов и текст между ними
  const groups: string[][] = [[]]
  const between: string[] = []
  let kind: ReturnType<typeof soundClass>
  for (const x of inner) {
    const group = groups.at(-1)!
    const own = soundClass(x)
    if (group.length && kind && own && own !== kind) {
      between.push(x)
      groups.push([])
      kind = undefined
      continue
    }
    group.push(x)
    kind ??= own
  }
  const parts: SlashPart[] = [{ text: s[0]! }]
  if (groups.every((g) => g.length)) groups.forEach((g, i) => { if (i) parts.push({ text: between[i - 1]! }); parts.push({ variants: g }) })
  else parts.push({ variants: inner })
  parts.push({ text: s[k]! })
  return parts.filter((p) => 'variants' in p || p.text)
}

export function countWords(text: string): number {
  return text.match(/[\p{L}\p{N}]+(?:[-'’][\p{L}\p{N}]+)*/gu)?.length ?? 0
}

export function normalizeLetter(s: string): string {
  return s.trim().toLowerCase()
}

/** Регистр и лишние пробелы не важны */
export function normalizeWord(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, ' ')
}

/**
 * Проверка поля с вариантами правильного ответа: ключ — список нормализованных вариантов, первый показывается
 * как правильный ответ. normalize — что не важно при сравнении (регистр, пробелы).
 */
export function variantsCheck(normalize: (s: string) => string): Pick<ExerciseModule, 'correct' | 'expected'> {
  return {
    correct: (expected, answer) => (expected as string[] | undefined)?.includes(normalize(String(answer))) ?? false,
    expected: (entry) => (entry as string[] | undefined)?.[0] ?? null,
  }
}
