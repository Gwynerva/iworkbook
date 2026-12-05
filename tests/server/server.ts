// Серверный код в тестах: база в памяти и автоимпорты Nitro, подменённые глобальными функциями.
import { vi } from 'vitest'
import { DatabaseSync } from 'node:sqlite'
import { schema } from '../../server/db/schema'
import * as auth from '../../server/utils/auth'
import * as copies from '../../server/utils/copies'
import * as errors from '../../server/utils/errors'
import * as files from '../../server/utils/files'
import * as rooms from '../../server/utils/rooms'
import * as sharedRoom from '../../server/utils/sharedRoom'
import * as workbooks from '../../server/utils/workbooks'

/** Новая база в памяти; useDb, настройки, uploadsDir и все серверные утилиты становятся глобальными */
export function serverDb(uploads = '/unused') {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys=ON')
  db.exec(schema)
  vi.stubGlobal('useDb', () => db)
  vi.stubGlobal('uploadsDir', () => uploads)
  vi.stubGlobal('getSetting', (key: string) => (db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined)?.value)
  vi.stubGlobal('setSetting', (key: string, value: string) => db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value))
  vi.stubGlobal('deleteSetting', (key: string) => db.prepare('DELETE FROM settings WHERE key = ?').run(key))
  for (const m of [auth, copies, errors, files, rooms, sharedRoom, workbooks]) for (const [k, v] of Object.entries(m)) vi.stubGlobal(k, v)
  return db
}

/** Дождаться отложенных рассылок (присутствие рассылается микрозадачей) */
export const flush = () => new Promise((resolve) => setTimeout(resolve))
