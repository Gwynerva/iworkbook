// Загруженные файлы: запись в таблице files и содержимое в uploads/<id>. Файл доступен, только когда есть и то и другое.
import { randomBytes } from 'node:crypto'
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { transaction } from './transaction'

export interface FileRecord {
  id: string
  name: string
  mime: string
  size: number
  created_at: number
}

export function filePath(id: string) {
  return join(uploadsDir(), id)
}

/** Лежит ли содержимое файла на диске */
export function onDisk(id: string) {
  return existsSync(filePath(id))
}

/** Доступный файл: есть и в базе, и на диске */
export function fileRecord(id: unknown): FileRecord | undefined {
  if (typeof id !== 'string' || !id) return undefined
  const row = useDb().prepare('SELECT id, name, mime, size, created_at FROM files WHERE id = ?').get(id) as FileRecord | undefined
  return row && onDisk(id) ? row : undefined
}

export function isImageMime(mime: string) {
  return mime.startsWith('image/')
}

/** Доступный файл-картинка: годится в иконку */
export function isImageFile(id: unknown): id is string {
  const file = fileRecord(id)
  return !!file && isImageMime(file.mime)
}

export type StoreFile = (data: Uint8Array, name: string, mime: string) => string

/**
 * Записать новые файлы одной транзакцией: work получает storeFile, который кладёт файл на диск и в базу.
 * Если work падает, база откатывается, а уже записанные на диск файлы удаляются.
 */
export function storingFiles<T>(work: (storeFile: StoreFile) => T): T {
  const db = useDb()
  const written: string[] = []
  try {
    return transaction(db, () => work((data, name, mime) => {
      const id = randomBytes(12).toString('base64url')
      writeFileSync(filePath(id), data)
      written.push(id)
      db.prepare('INSERT INTO files (id, name, mime, size, created_at) VALUES (?, ?, ?, ?, ?)').run(id, name, mime, data.length, Date.now())
      return id
    }))
  } catch (error) {
    for (const id of written) rmSync(filePath(id), { force: true })
    throw error
  }
}
