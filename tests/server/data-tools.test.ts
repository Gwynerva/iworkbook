import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { afterEach, expect, it } from 'vitest'
import { schema } from '../../server/db/schema'
import { backupData, restoreData } from '../../scripts/data-tools.mjs'
const temporary:string[]=[]
afterEach(()=>{for(const path of temporary.splice(0))rmSync(path,{recursive:true,force:true})})
it('restores a consistent SQLite snapshot and uploads while preserving previous data',async()=>{
  const root=mkdtempSync(join(tmpdir(),'iworkbook-backup-'));temporary.push(root)
  const data=join(root,'data'),copy=join(root,'backup');mkdirSync(join(data,'uploads'),{recursive:true})
  const db=new DatabaseSync(join(data,'app.db'));db.exec('PRAGMA journal_mode=WAL');db.exec(schema)
  db.prepare('INSERT INTO settings VALUES (?,?)').run('teacher_password','preserve-me')
  writeFileSync(join(data,'uploads','image'),'image-data')
  await backupData(data,copy)
  db.prepare('UPDATE settings SET value=?').run('changed');db.close()
  const result=restoreData(data,copy)
  expect(existsSync(result.previous!)).toBe(true)
  const restored=new DatabaseSync(join(data,'app.db'),{readOnly:true})
  expect(restored.prepare('SELECT value FROM settings').get()).toEqual({value:'preserve-me'});restored.close()
  expect(readFileSync(join(data,'uploads','image'),'utf8')).toBe('image-data')
  await expect(backupData(data,join(data,'..nested'))).rejects.toThrow('вне каталога')
  expect(()=>restoreData(data,data)).toThrow('раздельными')
  expect(()=>restoreData(data,root)).toThrow('раздельными')
  await expect(backupData(data,copy)).rejects.toThrow('уже существует')
})

it.each([
  ['incomplete schema', 'DROP TABLE highlights', /schema/],
  ['dangling reference', "PRAGMA foreign_keys = OFF; INSERT INTO highlights VALUES ('missing','block','[]')", /foreign key/],
  ['missing upload', "INSERT INTO files VALUES ('image','image.png','image/png',8,0)", /incomplete upload/],
  ['truncated upload', "INSERT INTO files VALUES ('short','short.png','image/png',12,0)", /incomplete upload/],
] as const)('rejects a snapshot with %s before changing active data', async (_label, damage, expected) => {
  const root = mkdtempSync(join(tmpdir(), 'iworkbook-invalid-backup-'))
  temporary.push(root)
  const data = join(root, 'data')
  const copy = join(root, 'copy')
  mkdirSync(join(data, 'uploads'), { recursive: true })
  const original = new DatabaseSync(join(data, 'app.db'))
  original.exec(schema)
  original.close()
  await backupData(data, copy)
  const damaged = new DatabaseSync(join(copy, 'app.db'))
  damaged.exec(damage)
  damaged.close()
  writeFileSync(join(copy, 'uploads', 'short'), 'x')
  expect(() => restoreData(data, copy)).toThrow(expected)
  const retry = join(root, 'retry')
  await expect(backupData(copy, retry)).rejects.toThrow(expected)
  expect(existsSync(retry)).toBe(false)
  const active = new DatabaseSync(join(data, 'app.db'), { readOnly: true })
  try {
    expect(active.prepare('SELECT count(*) AS n FROM highlights').get()).toEqual({ n: 0 })
  } finally {
    active.close()
  }
})
