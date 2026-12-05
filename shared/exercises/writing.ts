import { BlockError } from '../blocks/error'
import type { ExerciseBase, FillTableContent, FillCell } from '../blocks/types'
import { defineExercise, type Doc } from './model'

const manualWriting = {
  unchecked: true, typing: true,
  validAnswer: (v: unknown) => typeof v === 'string' && v.length <= 50_000,
  score: (doc: Doc, answers: Record<string, unknown>) => ({
    total: 0, correct: 0, wrong: 0, answered: doc.keys.filter(k => typeof answers[k] === 'string').length,
  }),
}

export const editing = defineExercise<ExerciseBase>({
  label: 'Редактирование текста', defaultTitle: 'Отредактируйте текст',
  parse: c => ({ doc: { tokens: [], keys: ['a'], initialHtml: c.text }, key: {}, errors: [] }),
  ...manualWriting,
})

function defaultRows(): FillCell[][] {
  return Array.from({ length: 2 }, (_, r) => Array.from({ length: 2 }, (_, c) => ({ id: 'c-' + r + '-' + c, text: '' })))
}

function normalizeRows(raw: unknown): FillCell[][] {
  if (!Array.isArray(raw) || !raw.length) return defaultRows()
  const width = Array.isArray(raw[0]) ? raw[0].length : 0
  if (!width) throw new BlockError('В таблице нужен хотя бы один столбец')
  const seen = new Set<string>()
  return raw.map(row => {
    if (!Array.isArray(row) || row.length !== width) throw new BlockError('Строки таблицы должны быть одной ширины')
    return row.map(cell => {
      if (!cell || typeof cell.id !== 'string' || !/^c-[\w-]{1,80}$/.test(cell.id) || seen.has(cell.id))
        throw new BlockError('Некорректный идентификатор ячейки')
      seen.add(cell.id)
      return { id: cell.id, text: typeof cell.text === 'string' ? cell.text : '' }
    })
  })
}

export const fillTable = defineExercise<FillTableContent>({
  label: 'Заполнение таблицы', defaultTitle: 'Заполните таблицу',
  defaults: () => ({ text: '', rows: defaultRows() }),
  normalize: (c, raw) => ({ ...c, rows: normalizeRows(raw.rows) }),
  parse(c) {
    const rows = c.rows ?? defaultRows()
    return { doc: { tokens: [], keys: rows.flat().filter(cell => !cell.text.trim()).map(cell => cell.id), rows }, key: {}, errors: [] }
  },
  ...manualWriting,
})
