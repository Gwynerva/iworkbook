// Общее для упражнений, где ученик выделяет слова: «Члены предложения» и «Выделить слова».
// Обычный текст; правильные отметки слов (roles) учитель задаёт щелчком в предпросмотре.
import type { MembersContent } from '../blocks/types'
import { Builder, type ExerciseKey, type Parsed } from './model'

/** Вариант выделения слова: подпись в меню и CSS-класс, которым слово оформляется */
export interface WordTool {
  label: string
  class: string
}

/** Все варианты выделения всех упражнений; id вариантов не пересекаются */
const TOOLS: Record<string, WordTool> = {}
export function registerTools(tools: Record<string, WordTool>) {
  Object.assign(TOOLS, tools)
}
export function toolLabel(tool: string): string {
  return TOOLS[tool]?.label ?? tool
}
export function toolClass(tool: string): string {
  return TOOLS[tool]?.class ?? ''
}

/** Каждое слово текста — элемент, которому можно назначить один из вариантов tools */
export function parseWords(text: string, roles: Record<string, string>, tools: readonly string[]): Parsed {
  const b = new Builder()
  b.text(text, (run) => {
    for (const part of run.split(/([\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*)/u)) {
      if (!part) continue
      if (/^[\p{L}\p{N}]/u.test(part)) b.item({ k: 'word', key: `w${b.keys.length}`, text: part })
      else b.push({ k: 'text', text: part })
    }
  })
  const key: ExerciseKey = {}
  for (const k of b.keys) {
    if (roles[k] && tools.includes(roles[k])) key[k] = roles[k]
  }
  return { doc: { ...b.doc(), tools: [...tools] }, key, errors: [] }
}

/** Отметки слов в каноническом виде: только существующие слова и допустимые варианты */
export function normalizeRoles(text: string, raw: unknown, tools: readonly string[]): MembersContent['roles'] {
  if (!raw || typeof raw !== 'object') return undefined
  const roles = parseWords(text, raw as Record<string, string>, tools).key as Record<string, string>
  return Object.keys(roles).length ? roles : undefined
}

export const wordsTexts = {
  expectedText: (expected: unknown) => toolLabel(String(expected)).toLowerCase(),
  nothingText: 'не выделять',
}
