import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { checkSchema, schema } from '../db/schema'

import { transaction } from './transaction'

let db: DatabaseSync | undefined

export function dataDir(): string {
  return resolve(useRuntimeConfig().dataDir)
}

export function uploadsDir(): string {
  return join(dataDir(), 'uploads')
}

export function useDb(): DatabaseSync {
  if (db) return db

  mkdirSync(uploadsDir(), { recursive: true })
  const connection = new DatabaseSync(join(dataDir(), 'app.db'))
  try {
    connection.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')
    transaction(connection, () => {
      const existing = connection.prepare("SELECT 1 FROM sqlite_schema WHERE type = 'table' LIMIT 1").get()
      if (!existing) connection.exec(schema)
      checkSchema(connection)
    })
    db = connection
  } catch (error) {
    connection.close()
    throw error
  }
  return db
}

export function getSetting(key: string): string | undefined {
  const row = useDb().prepare('SELECT value FROM settings WHERE key = ?').get(key) as { value: string } | undefined
  return row?.value
}

export function setSetting(key: string, value: string) {
  useDb()
    .prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, value)
}

export function deleteSetting(key: string) {
  useDb().prepare('DELETE FROM settings WHERE key = ?').run(key)
}
