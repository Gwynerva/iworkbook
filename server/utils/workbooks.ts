import { randomUUID } from 'node:crypto'
import { transaction } from './transaction'
import { secureBlock } from './blockServer'
import { httpError } from './errors'
import { fileRecord } from './files'
import { isExercise, parseExercise, type Parsed } from '#shared/exercise'
import { BlockError, canonical, normalizeBlocks } from '#shared/blocks/canonical'
import type { Block, CopyBlock, ExerciseContent } from '#shared/types'

export interface WorkbookRow {
  id: string
  title: string
  /** Блоки мастер-тетради в каноническом виде */
  doc_json: string
  /** Растёт с каждым сохранением: защищает от перезаписи из другой вкладки */
  version: number
  icon_file_id: string | null
  position: number
  created_at: number
  updated_at: number
}

export function getWorkbook(id: string): WorkbookRow {
  const row = useDb().prepare('SELECT * FROM workbooks WHERE id = ?').get(id) as WorkbookRow | undefined
  if (!row) throw httpError(404, 'Тетрадь не найдена')
  return row
}

export function createWorkbook(title: string, blocks: Block[] = []): string {
  const id = randomUUID()
  const now = Date.now()
  // Новая тетрадь встаёт в начало списка
  const { top } = useDb().prepare('SELECT COALESCE(MIN(position), 0) - 1 AS top FROM workbooks').get() as { top: number }
  useDb()
    .prepare('INSERT INTO workbooks (id, title, doc_json, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .run(id, title, canonical(blocks), top, now, now)
  return id
}

/** Имя учителя: показывается в кабинете и ученикам рядом с названием тетради. */
export function teacherName(): string {
  return getSetting('teacher_name') ?? ''
}

/** Id и ссылка иконки всего сайта (шапки и favicon). */
export const SITE_ICON = 'site_icon_file_id'
export function siteIconId(): string | null {
  return getSetting(SITE_ICON) ?? null
}
export function siteIconUrl(): string | null {
  return iconUrl(siteIconId())
}

/** Ссылка на иконку, если файл ещё доступен. */
export function iconUrl(fileId: string | null | undefined): string | null {
  return fileRecord(fileId) ? `/files/${fileId}` : null
}

/** Сколько в тетради упражнений и блоков теории. */
export function blockCounts(blocks: Block[]) {
  return { exercises: blocks.filter((b) => isExercise(b.type)).length, theory: blocks.filter((b) => b.type === 'theory').length }
}

/** Ошибка формы присланных данных → ответ 400 */
export function badBlocks<T>(work: () => T): T {
  try { return work() }
  catch (error) {
    if (error instanceof BlockError) throw httpError(400, error.message)
    throw error
  }
}

/** Присланные блоки мастер-тетради в каноническом и безопасном виде */
export function cleanBlocks(input: unknown): Block[] {
  return badBlocks(() => normalizeBlocks(input).map(secureBlock))
}

export function getBlocks(row: WorkbookRow): Block[] {
  return JSON.parse(row.doc_json)
}

/** Блоки вместе с разобранными упражнениями */
export function material<B extends CopyBlock>(blocks: B[]) {
  const parsed = new Map<string, Parsed>()
  for (const b of blocks) if (isExercise(b.type)) parsed.set(b.id, parseExercise(b.type, b.content as ExerciseContent))
  return { blocks, byId: new Map(blocks.map((b) => [b.id, b])), parsed }
}

export const WORKBOOK_CHANGED = 'Тетрадь уже изменена в другой вкладке. Обновите страницу, чтобы увидеть её текущий вид'

/**
 * Сохранение мастер-тетради — единственный путь, которым её правки доходят до учеников.
 * В одной транзакции: копии учеников приводятся в соответствие (см. reconcileCopy), затем меняется сама тетрадь —
 * только если её версия всё ещё row.version, иначе 409 и ничего не меняется.
 * Если канонический вид не изменился, ничего не записывается. Возвращает, было ли что сохранять.
 */
export function saveWorkbookBlocks(row: WorkbookRow, blocks: Block[]): boolean {
  const next = canonical(blocks)
  if (next === row.doc_json) return false
  const db = useDb(), previous = getBlocks(row)
  transaction(db, () => {
    for (const copy of copiesOf(row.id)) masterChanged(copy, previous, blocks)
    const saved = db.prepare('UPDATE workbooks SET doc_json = ?, version = version + 1, updated_at = ? WHERE id = ? AND version = ?').run(next, Date.now(), row.id, row.version)
    if (!saved.changes) throw httpError(409, WORKBOOK_CHANGED)
  })
  return true
}
