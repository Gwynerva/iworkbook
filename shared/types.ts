import type { Doc, ExerciseKey, Score, Verdict } from './exercise'
import type { BlockType, OwnBlock, OwnMeta } from './blocks/types'

export type FeedbackMode = 'off' | 'highlight' | 'autocorrect'

export const FEEDBACK_LABELS: Record<FeedbackMode, string> = {
  off: 'Без результатов',
  highlight: 'Подсвечивать ошибки',
  autocorrect: 'Ошибки с ответами',
}

export type { Block, BlockType, CopyBlock, ExerciseContent, LinkContent, OwnBlock, OwnMeta, SectionContent, TheoryContent } from './blocks/types'
export { BLOCK_LABELS } from './blocks/registry'

export interface HomeworkLink { from: number; to: number; href: string }

export interface HomeworkItem {
  /** Только в ответе учителю: результат текущих ответов упражнения. */
  score?: Score
  /** Только в ответе браузеру: раздел тетради, из которого взят блок, — подраздел по умолчанию */
  section?: string
  id: string
  /** Блок тетради (упражнение, теория, ссылка). Пустая строка — текстовый пункт без блока */
  blockId: string
  /** Текстовый пункт: что сделать («прислать скриншот») */
  text?: string
  links?: HomeworkLink[]
  /** Дата занятия «ГГГГ-ММ-ДД», к которому задано; null — без даты */
  due: string | null
  /** Своё название подраздела внутри даты; нет — раздел тетради */
  group?: string
  /** Комментарий учителя к заданию, виден ученику */
  note?: string
  /**
   * Пометка «Сделано»: её ставит ученик (или учитель) для себя.
   * С «Готово» учителя и с заполненностью упражнения не связана и ничего не закрывает.
   */
  done: boolean
  addedAt: number
}

export interface CopySettings {
  hidden: string[]
  feedback: Record<string, FeedbackMode>
  /** Порядок списка — порядок заданий внутри даты */
  homework: HomeworkItem[]
  /** Дата → заметка учителя к этому занятию. Ученику не передаётся */
  homeworkNotes: Record<string, string>
  /** Общая заметка учителя об ученике над всеми датами. Ученику не передаётся */
  homeworkNote: string
  /** Даты, скрытые от ученика целиком («» — раздел «Без даты»): их задания ему не передаются */
  homeworkHiddenDates: string[]
  /** Собственные блоки копии: личные «Л» и прежние версии «С», в порядке их следования в тетради */
  blocks: OwnBlock[]
  /** Блок → комментарий учителя к заданию, виден ученику */
  comments: Record<string, string>
  /** Цвет ученика из палитры shared/studentColors.generated.ts; выдаётся автоматически при добавлении */
  color?: string
  /** Место в ленте занятия; без значения — по дате добавления */
  order?: number
}

/** Блок в том виде, в каком он уходит в браузер. Ученику — без ключа ответов. */
export interface ViewBlock {
  code?: string
  /** Собственный блок копии: личный или прежняя версия */
  own?: OwnMeta
  /** Комментарий учителя к заданию */
  comment?: string
  id: string
  type: BlockType
  title: string
  level?: number
  feedback: FeedbackMode
  hidden?: boolean
  html?: string
  fileUrl?: string
  fileName?: string
  fileMime?: string
  url?: string
  label?: string
  doc?: Doc
  sample?: string
  instruction?: string
  key?: ExerciseKey
}

export interface BlockState {
  /** Общие поля ответов: их меняют и ученик, и учитель */
  answers: Record<string, unknown>
  /** item → верно / не указано / неверно (что именно видно, зависит от роли и режима проверки) */
  verdicts: Record<string, Verdict>
  /** item → правильный ответ для подсказки (учителю всегда, ученику — в режиме «Ошибки с ответами») */
  expected: Record<string, unknown>
  /** Учитель засчитал упражнение: поля закрыты для обоих до отмены */
  done: boolean
  started: boolean
  /** Пометки маркером: закрашенные отрезки размечаемого текста блока (см. shared/annotations.ts). На проверку не влияют */
  highlights: HighlightRange[]
  /** Только учителю */
  score?: Score
}

export type HighlightColor = 'yellow' | 'green' | 'blue' | 'pink'
export const HIGHLIGHT_COLORS: HighlightColor[] = ['yellow', 'green', 'blue', 'pink']
/** Закрашенный отрезок: позиции [from, to) и цвет */
export type HighlightRange = [from: number, to: number, color: HighlightColor]

export type Role = 'teacher' | 'student'

export interface CopyState {
  role: Role
  copy: {
    id: string
    alias: string
    color?: string
    workbookId?: string
    linkCode?: string
  }
  title: string
  teacherName?: string
  icon?: string | null
  siteIcon?: string | null
  blocks: ViewBlock[]
  states: Record<string, BlockState>
  homework: HomeworkItem[]
  /** Только учителю: заметки к датам и общая заметка */
  homeworkNotes?: Record<string, string>
  homeworkNote?: string
  homeworkHiddenDates?: string[]
}

export interface VisibleBlock {
  blockId: string
  scope: 'main' | 'homework'
  hwId?: string
  code?: string
  offset?: { kind: 'token' | 'text' | 'field'; value: number }
  progress: number
}

export interface ViewportPosition {
  focus?: { target: VisibleBlock; at: number }
  blocks: VisibleBlock[]
  primary?: VisibleBlock
}

export interface Presence {
  online: boolean
  active: boolean
  viewport?: ViewportPosition
  activity?: 'reading' | 'interacting' | 'idle'
}

export interface Participant {
  id: string
  name: string
  role: Role
  active: boolean
  lastActiveAt?: number
  progress?: number
  last?: boolean
  withYou?: boolean
  viewport?: ViewportPosition
  activity?: 'reading' | 'interacting' | 'idle'
}

export type ClientMessage =
  | { t: 'subscribe'; copies: string[] }
  | { t: 'answer'; blockId: string; key: string; value: unknown }
  /** Только учитель: засчитать упражнение («Готово») или вернуть в работу */
  | { t: 'done'; blockId: string; done: boolean }
  /** Ученик или учитель: пометка «Сделано» у задания ДЗ */
  | { t: 'hwDone'; hwId: string; done: boolean }
  | { t: 'pulse'; active: boolean; viewport: ViewportPosition; activity: 'reading' | 'interacting' | 'idle'; panels?: { copyId: string; viewport: ViewportPosition }[] }
  /** Закрасить маркером отрезок [from, to) (color = null — стереть) */
  | { t: 'highlight'; blockId: string; from: number; to: number; color: HighlightColor | null }
  /** Начать упражнение заново: стереть ответы и ход выполнения. Ученик — пока учитель не засчитал блок */
  | { t: 'reset'; blockId: string }

export interface StudentSummary { color?:string;id:string;done:number;total:number;progress:number;homeworkPending:number;lastActiveAt:number|null }

export type ServerMessage =
  | {t:'summaries';summaries:StudentSummary[]}
  | { t: 'participants'; participants: Participant[] }
  | { t: 'workbookChanged' }
  | { t: 'state'; state: CopyState }
  | { t: 'block'; copyId: string; blockId: string; state: BlockState }
  | { t: 'closed'; copyId: string }
  | { t: 'error'; message: string }
