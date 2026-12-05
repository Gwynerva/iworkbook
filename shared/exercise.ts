// Упражнения: разбор разметки, проверка ответов и подсчёт результатов. Работает одинаково в браузере
// (предпросмотр, вид учителя) и на сервере (проверка ответов ученика).
// Каждый вид упражнения описан своим модулем в shared/exercises; здесь — общий вход для остального кода.
export * from './exercises/index'
export { countWords } from './exercises/model'
export type { Doc, ExerciseKey, ExerciseModule, MatchSide, Parsed, Score, Token, Verdict } from './exercises/model'
export { PUNCT_MARKS, punctuationMarks, slotNumber, slotSides } from './exercises/punctuation'
export { JOIN_LABELS, type JoinMode } from './exercises/brackets'
export { ESSAY_KEY } from './exercises/essay'
export { MARK_LABELS, MARK_STYLES, type MarkStyle } from './exercises/marks'
export { MEMBER_LABELS, MEMBER_ROLES, type MemberRole } from './exercises/members'
export { toolClass, toolLabel } from './exercises/words'
