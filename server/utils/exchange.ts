// Экспорт и импорт мастер-тетради zip-архивом. Формат описан в shared/blocks/exchange.ts.
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate'
import { secureBlock } from './blockServer'
import { httpError } from './errors'
import { fileRecord, filePath, isImageMime, storingFiles } from './files'
import { canonical } from '#shared/blocks/canonical'
import { FILES_FOLDER, NOTEBOOK_ENTRY, NOTEBOOK_FORMAT, NOTEBOOK_VERSION, parseNotebook, referencedFiles, relocateBlocks, type NotebookDoc, type NotebookFile } from '#shared/blocks/exchange'

/** Сколько всего можно распаковать из одного архива: защита от zip-бомбы */
export const MAX_UNPACKED = 500 * 1024 * 1024

/** Архив тетради: блоки, иконка и все файлы, на которые они ссылаются */
export function exportWorkbook(row: WorkbookRow): Uint8Array {
  const blocks = getBlocks(row)
  const archive: Zippable = {}
  const files: NotebookFile[] = []
  for (const id of new Set([...referencedFiles(blocks), ...(row.icon_file_id ? [row.icon_file_id] : [])])) {
    const file = fileRecord(id)
    if (!file) continue
    files.push({ id, name: file.name, mime: file.mime })
    // Картинки и документы уже сжаты — кладём как есть
    archive[FILES_FOLDER + id] = [readFileSync(filePath(id)), { level: 0 }]
  }
  const doc: NotebookDoc = { format: NOTEBOOK_FORMAT, v: NOTEBOOK_VERSION, title: row.title, blocks, files }
  if (row.icon_file_id && files.some((f) => f.id === row.icon_file_id)) doc.icon = row.icon_file_id
  archive[NOTEBOOK_ENTRY] = strToU8(canonical(doc))
  return zipSync(archive)
}

/** Распаковать архив, не выходя за MAX_UNPACKED в сумме */
function unpack(data: Uint8Array): Record<string, Uint8Array> {
  let total = 0
  try {
    return unzipSync(data, {
      filter: (file) => {
        total += file.originalSize
        if (total > MAX_UNPACKED) throw httpError(413, 'Архив тетради слишком большой')
        return true
      },
    })
  } catch (error) {
    if (total > MAX_UNPACKED) throw error
    throw httpError(400, 'Не удалось прочитать файл: это не архив тетради')
  }
}

/** Создаёт новую тетрадь из архива. Возвращает её id */
export function importWorkbook(data: Uint8Array): string {
  const entries = unpack(data)
  const entry = entries[NOTEBOOK_ENTRY]
  if (!entry) throw httpError(400, 'Это не файл тетради')
  const doc = badBlocks(() => {
    let raw: unknown
    try { raw = JSON.parse(strFromU8(entry)) } catch { throw httpError(400, 'Файл тетради повреждён') }
    return parseNotebook(raw)
  })
  return storingFiles((storeFile) => {
    const files = new Map<string, string>()
    for (const file of doc.files) {
      const bytes = entries[FILES_FOLDER + file.id]
      if (bytes) files.set(file.id, storeFile(bytes, file.name, file.mime))
    }
    const id = createWorkbook(doc.title, relocateBlocks(doc.blocks, randomUUID, files).map(secureBlock))
    const icon = doc.icon && files.get(doc.icon)
    if (icon && isImageMime(doc.files.find((f) => f.id === doc.icon)?.mime ?? '')) useDb().prepare('UPDATE workbooks SET icon_file_id = ? WHERE id = ?').run(icon, id)
    return id
  })
}
