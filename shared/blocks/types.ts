// Стандартный блок тетради. Любой блок — теория, упражнение, раздел — хранится и передаётся
// в одном и том же виде: { id, type, title, content }. Форма content строго своя у каждого типа
// и приводится к каноническому виду функцией normalize из определения типа (см. registry.ts).
import type { ExerciseType } from '../exercises/index'

export type BlockType = 'section' | 'theory' | 'link' | ExerciseType

/** Раздел: только заголовок (title блока) и глубина вложенности 1–3 */
export interface SectionContent {
  level: number
}
export interface TheoryContent {
  html: string
}
export interface LinkContent {
  url: string
  fileId: string
  label: string
}

/** Общее для всех упражнений. Необязательные поля в каноническом виде отсутствуют, если пусты */
export interface ExerciseBase {
  /** Разметка упражнения (см. shared/exercise.ts); у «Свободного ответа» — условие */
  text: string
  instruction?: string
  sample?: string
}
export interface PunctuationContent extends ExerciseBase {
  /** Знаки, которые расставляет ученик; нет — только запятые */
  marks?: string[]
  numbered?: boolean
  disabledSlots?: string[]
}
export interface MembersContent extends ExerciseBase {
  /** Ключ слова → правильный вариант */
  roles?: Record<string, string>
}
export interface MarksContent extends MembersContent {
  /** Какие маркеры доступны ученику; нет — все */
  tools?: string[]
}
export interface EssayContent extends ExerciseBase {
  /** Желаемый минимум слов */
  minWords?: number
}
/** Элемент столбца в «Соответствии»: текст, картинка или и то и другое */
export interface MatchItem {
  text?: string
  fileId?: string
}
export interface MatchingContent extends ExerciseBase {
  pairs?: { left: MatchItem; right: MatchItem }[]
}
export interface PairsContent extends ExerciseBase {
  /** Показывать перевод, спрашивать слово */
  reverse?: boolean
}

export interface FillCell { id: string; text: string }
export interface FillTableContent extends ExerciseBase { rows?: FillCell[][] }

export interface ContentMap {
  stress: ExerciseBase
  editing: ExerciseBase
  fillTable: FillTableContent
  section: SectionContent
  theory: TheoryContent
  link: LinkContent
  gaps: ExerciseBase
  brackets: ExerciseBase
  punctuation: PunctuationContent
  members: MembersContent
  marks: MarksContent
  table: ExerciseBase
  matching: MatchingContent
  essay: EssayContent
  cards: PairsContent
  dictation: PairsContent
}

/** Содержимое любого упражнения — для кода, который работает со всеми типами упражнений сразу */
export type ExerciseContent = ExerciseBase & Partial<PunctuationContent & MarksContent & EssayContent & PairsContent & MatchingContent & FillTableContent>

export interface Block<T extends BlockType = BlockType> {
  /** Постоянный идентификатор, уникален в пределах тетради */
  id: string
  type: T
  title: string
  content: ContentMap[T]
}

/**
 * Пометка собственного блока копии ученика:
 *   personal — личный блок, созданный учителем прямо в копии (постфикс «Л»);
 *   old      — прежняя версия мастер-блока или личного блока, в которую ученик уже вносил данные (постфикс «С»).
 * n — постоянный номер в своей серии внутри копии, of — блок, чьей прежней версией является «С».
 */
export interface OwnMeta {
  kind: 'personal' | 'old'
  n: number
  of?: string
}

/** Блок в составе копии ученика: мастер-блок (own нет) или собственный блок копии */
export type CopyBlock = Block & { own?: OwnMeta }

/** Собственный блок копии в том виде, в каком он хранится: с якорями положения среди мастер-блоков */
export interface OwnBlock extends Block {
  own: OwnMeta
  /** Блок, сразу после которого стоит этот (мастер или собственный); null — в самом начале */
  after: string | null
  /** Раздел, в котором стоит блок, — запасной якорь на случай, если блок after исчез */
  in: string | null
}
