import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { strToU8, unzipSync, zipSync } from 'fflate'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { schema } from '../../server/db/schema'
import * as workbooks from '../../server/utils/workbooks'
import * as copies from '../../server/utils/copies'
import { exportWorkbook, importWorkbook } from '../../server/utils/exchange'
import { canonical, normalizeBlocks } from '../../shared/blocks/canonical'
import type { Block } from '../../shared/types'

let db: DatabaseSync
let dir: string
beforeEach(() => {
  db = new DatabaseSync(':memory:'); db.exec('PRAGMA foreign_keys=ON'); db.exec(schema)
  dir = mkdtempSync(join(tmpdir(), 'exchange-'))
  vi.stubGlobal('useDb', () => db); vi.stubGlobal('uploadsDir', () => dir)
  vi.stubGlobal('createError', (v: any) => new Error(v.message || v.statusMessage || 'Ошибка'))
  for (const m of [workbooks, copies]) for (const [k, v] of Object.entries(m)) vi.stubGlobal(k, v)
})
afterEach(() => { db.close(); vi.unstubAllGlobals(); rmSync(dir, { recursive: true, force: true }) })

function file(id: string, name: string, mime: string, body: string) {
  writeFileSync(join(dir, id), body)
  db.prepare('INSERT INTO files (id, name, mime, size, created_at) VALUES (?, ?, ?, ?, ?)').run(id, name, mime, body.length, 1)
}
const source: Block[] = normalizeBlocks([
  { id: 's', type: 'section', title: 'Раздел', content: { level: 1 } },
  { id: 't', type: 'theory', title: 'Правило', content: { html: '<p>Схема: <img src="/files/pic-1" alt="схема"></p>' } },
  { id: 'l', type: 'link', title: 'Памятка', content: { url: '', fileId: 'doc-2', label: 'Памятка' } },
  { id: 'e', type: 'marks', title: 'Выделите', content: { text: 'Мама мыла раму', roles: { w0: 'bold' }, tools: ['bold', 'italic'] } },
  { id: 'lost', type: 'link', title: 'Нет файла', content: { url: 'https://example.com', fileId: 'missing', label: '' } },
  { id: 'stress', type: 'stress', title: '', content: { text: 'Иксы добелА', vertical:true } },
  { id: 'edit', type: 'editing', title: '', content: { text: '<p><em>Черновик</em></p>' } },
  { id: 'fill', type: 'fillTable', title: '', content: { text: '', rows: [[{id:'c-a',text:'Значение'}, {id:'c-b',text:''}]] } },
])

it('экспорт и импорт дают ту же тетрадь с новыми id блоков и файлов', () => {
  file('pic-1', 'схема.png', 'image/png', 'PNG'); file('doc-2', 'памятка.pdf', 'application/pdf', 'PDF'); file('icon-3', 'иконка.png', 'image/png', 'ICON'); file('unused', 'лишний.png', 'image/png', 'X')
  // Тетрадь хранится в том виде, в каком её сохраняет редактор: содержимое уже очищено
  const blocks = workbooks.cleanBlocks(source)
  const id = workbooks.createWorkbook('Русский язык', blocks)
  db.prepare('UPDATE workbooks SET icon_file_id = ? WHERE id = ?').run('icon-3', id)
  const archive = exportWorkbook(workbooks.getWorkbook(id))
  expect(Object.keys(unzipSync(archive)).sort()).toEqual(['files/doc-2', 'files/icon-3', 'files/pic-1', 'notebook.json'])

  const copy = workbooks.getWorkbook(importWorkbook(archive))
  const imported = workbooks.getBlocks(copy)
  expect(copy.title).toBe('Русский язык')
  expect(imported.map((b) => b.id)).not.toEqual(blocks.map((b) => b.id))
  const picture = (imported[1]!.content as { html: string }).html.match(/\/files\/([\w-]+)/)![1]!
  const document = (imported[2]!.content as { fileId: string }).fileId
  expect(new Set([picture, document, copy.icon_file_id, 'pic-1', 'doc-2', 'icon-3']).size).toBe(6)
  expect(readFileSync(join(dir, picture), 'utf8')).toBe('PNG'); expect(readFileSync(join(dir, document), 'utf8')).toBe('PDF'); expect(readFileSync(join(dir, copy.icon_file_id!), 'utf8')).toBe('ICON')
  expect(db.prepare('SELECT name, mime FROM files WHERE id = ?').get(picture)).toEqual({ name: 'схема.png', mime: 'image/png' })
  // С точностью до id блоков и файлов содержимое совпадает
  const restored = imported.map((b, i) => ({ ...b, id: blocks[i]!.id }))
  expect(canonical(restored).replaceAll(picture, 'pic-1').replaceAll(document, 'doc-2')).toBe(canonical(blocks))
  // Повторный экспорт импортированной тетради снова импортируется
  expect(workbooks.getBlocks(workbooks.getWorkbook(importWorkbook(exportWorkbook(copy))))).toHaveLength(blocks.length)
})

it('отклоняет чужие и повреждённые файлы, ничего не создавая', () => {
  const pack = (doc: unknown, extra: Record<string, Uint8Array> = {}) => zipSync({ 'notebook.json': strToU8(JSON.stringify(doc)), ...extra })
  expect(() => importWorkbook(strToU8('не архив'))).toThrow('не архив тетради')
  expect(() => importWorkbook(zipSync({ 'readme.txt': strToU8('x') }))).toThrow('не файл тетради')
  expect(() => importWorkbook(zipSync({ 'notebook.json': strToU8('{') }))).toThrow('повреждён')
  expect(() => importWorkbook(pack({ format: 'other', v: 1 }))).toThrow('не файл тетради')
  expect(() => importWorkbook(pack({ format: 'workbook', v: 2, blocks: [] }))).toThrow('другой версии')
  expect(() => importWorkbook(pack({ format: 'workbook', v: 1, title: 'Т', files: [{ id: 'f', name: 'f.png', mime: 'image/png' }], blocks: [{ id: 'a', type: 'video' }] }, { 'files/f': strToU8('F') }))).toThrow('Неверный блок')
  expect(db.prepare('SELECT COUNT(*) n FROM workbooks').get()).toEqual({ n: 0 }); expect(db.prepare('SELECT COUNT(*) n FROM files').get()).toEqual({ n: 0 }); expect(readdirSync(dir)).toEqual([])
})

it('импорт очищает содержимое и не выходит за папку файлов', () => {
  const archive = zipSync({
    'notebook.json': strToU8(JSON.stringify({ format: 'workbook', v: 1, title: ' Чужая ', files: [{ id: '../../../evil', name: 'x', mime: 'text/html' }], blocks: [{ id: 'a', type: 'theory', title: 'Т', content: { html: '<p onclick="x()">Текст</p><script>1</script>' } }, { id: 'b', type: 'link', title: '', content: { url: 'javascript:alert(1)', fileId: '', label: '' } }] })),
    'files/../../evil': strToU8('X'),
  })
  const row = workbooks.getWorkbook(importWorkbook(archive))
  expect(row.title).toBe('Чужая'); expect(workbooks.getBlocks(row).map((b) => b.content)).toEqual([{ html: '<p>Текст</p>' }, { url: '', fileId: '', label: '' }])
  expect(readdirSync(dir)).toEqual([])
})
