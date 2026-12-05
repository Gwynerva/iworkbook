// Файл тетради для экспорта и импорта: zip-архив с notebook.json и вложенными файлами в папке files/.
// notebook.json — та же каноническая запись блоков, что хранится в базе, поэтому формат не нужно
// поддерживать отдельно: новый тип блока экспортируется и импортируется сам.
import { BlockError, normalizeBlocks } from './canonical'
import { blockDefinition } from './registry'
import type { Block } from './types'

export const NOTEBOOK_FORMAT = 'workbook'
export const NOTEBOOK_VERSION = 1
export const NOTEBOOK_ENTRY = 'notebook.json'
export const FILES_FOLDER = 'files/'

export interface NotebookFile {
  id: string
  name: string
  mime: string
}

export interface NotebookDoc {
  format: typeof NOTEBOOK_FORMAT
  v: typeof NOTEBOOK_VERSION
  title: string
  blocks: Block[]
  /** Иконка тетради — один из файлов архива */
  icon?: string
  /** Файлы, лежащие в архиве: картинки и документы, на которые ссылаются блоки */
  files: NotebookFile[]
}

/** Загруженные файлы, на которые ссылаются блоки */
export function referencedFiles(blocks: Block[]): string[] {
  return [...new Set(blocks.flatMap((b) => blockDefinition(b.type).fileIds(b.content)))]
}

/** Проверяет и приводит к каноническому виду содержимое notebook.json */
export function parseNotebook(raw: unknown): NotebookDoc {
  const doc = raw as Partial<NotebookDoc> | null
  if (!doc || typeof doc !== 'object' || doc.format !== NOTEBOOK_FORMAT) throw new BlockError('Это не файл тетради')
  if (doc.v !== NOTEBOOK_VERSION) throw new BlockError('Файл тетради создан в другой версии сайта')
  const files = (Array.isArray(doc.files) ? doc.files : []).filter((f) => f && typeof f.id === 'string' && /^[\w-]+$/.test(f.id))
    .map((f) => ({ id: f.id, name: String(f.name ?? f.id), mime: String(f.mime ?? 'application/octet-stream') }))
  return {
    format: NOTEBOOK_FORMAT,
    v: NOTEBOOK_VERSION,
    title: typeof doc.title === 'string' && doc.title.trim() ? doc.title.trim() : 'Тетрадь',
    blocks: normalizeBlocks(doc.blocks),
    icon: typeof doc.icon === 'string' && files.some((f) => f.id === doc.icon) ? doc.icon : undefined,
    files,
  }
}

/**
 * Блоки для новой тетради: каждый блок получает новый id (одну тетрадь можно импортировать много раз),
 * ссылки на файлы переводятся на их новые id. Ссылка на файл, которого нет в архиве, остаётся как была.
 */
export function relocateBlocks(blocks: Block[], newId: () => string, files: Map<string, string>): Block[] {
  return blocks.map((b) => ({ ...b, id: newId(), content: blockDefinition(b.type).mapFiles(b.content, (id) => files.get(id) ?? id) }))
}
