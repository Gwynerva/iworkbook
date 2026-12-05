import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { DatabaseSync } from 'node:sqlite'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { strToU8, zipSync } from 'fflate'
import * as workbooks from '../../server/utils/workbooks'
import * as copies from '../../server/utils/copies'
import * as rooms from '../../server/utils/rooms'
import * as presence from '../../server/utils/sharedRoom'
import { httpError, passwordInput, stringInput } from '../../server/utils/errors'
import { checkLoginThrottle, registerLoginResult } from '../../server/utils/auth'
import { importWorkbook, MAX_UNPACKED } from '../../server/utils/exchange'
import { normalizeBlocks } from '../../shared/blocks/canonical'
import type { Block } from '../../shared/types'
import { serverDb } from './server'

let db: DatabaseSync
beforeEach(() => { db = serverDb() })
afterEach(() => { db.close(); vi.unstubAllGlobals() })

const section: Block = { id: 's', type: 'section', title: 'Раздел', content: { level: 1 } }
const exercise: Block = { id: 'e', type: 'gaps', title: 'Пропуски', content: { text: 'М/а/ма м/ы/ла раму.' } }
function setup() {
  const id = workbooks.createWorkbook('Тетрадь', normalizeBlocks([section, exercise]))
  return { id, copy: copies.getCopy(copies.createCopy(id, 'Анна')) }
}
function thrown(work: () => unknown): any {
  try { work() } catch (error) { return error }
  throw new Error('ожидалась ошибка')
}
function peer(workbookId: string, role: 'student' | 'teacher', copyId?: string) {
  const sent: any[] = []
  const session = role === 'teacher' ? 'teacher-session' : undefined
  if (session) db.prepare('INSERT OR IGNORE INTO sessions VALUES (?, ?, ?)').run(session, 0, Date.now() + 60_000)
  return { context: { workbookId, role, copyId, session }, sent, send: (s: string) => sent.push(JSON.parse(s)), close: vi.fn() } as any
}

describe('ошибки API', () => {
  it('текст ошибки доходит до клиента и в message, и в statusMessage', () => {
    const error = httpError(400, 'Выберите дату занятия')
    expect(error).toMatchObject({ statusCode: 400, statusMessage: 'Выберите дату занятия', message: 'Выберите дату занятия' })
    expect(error.toJSON()).toMatchObject({ statusCode: 400, message: 'Выберите дату занятия' })
  })
  it('проверяет строки и пароли из запроса', () => {
    expect(stringInput('  Анна  ', 80)).toBe('Анна')
    expect(stringInput({ trim: 1 }, 80)).toBe('')
    expect(stringInput('x'.repeat(100), 10)).toHaveLength(10)
    for (const bad of [undefined, 12345678, 'short', 'x'.repeat(1025)]) expect(thrown(() => passwordInput(bad)).statusCode).toBe(400)
    expect(passwordInput('12345678')).toBe('12345678')
  })
})

describe('защита от потерянных обновлений', () => {
  it('мастер-тетрадь по устаревшей версии не сохраняется: 409, копии не тронуты', () => {
    const { id, copy } = setup()
    copies.saveAnswer(copy.id, 'e', 'g0', 'а', 'student')
    const stale = workbooks.getWorkbook(id)
    workbooks.saveWorkbookBlocks(workbooks.getWorkbook(id), normalizeBlocks([section, exercise, { ...exercise, id: 'new' }]))
    const before = workbooks.getWorkbook(id), copyBefore = copies.getCopy(copy.id)
    expect(thrown(() => workbooks.saveWorkbookBlocks(stale, normalizeBlocks([section]))).statusCode).toBe(409)
    expect(workbooks.getWorkbook(id)).toEqual(before)
    expect(copies.getCopy(copy.id)).toEqual(copyBefore)
  })
  it('копия ученика по устаревшей версии не сохраняется: 409', () => {
    const { copy } = setup()
    const stale = copies.getCopy(copy.id), full = copies.copyDoc(copy).blocks
    const mine = (id: string, n: number) => ({ id, type: 'gaps', title: 'Личное', content: { text: 'Л/и/чное' }, own: { kind: 'personal', n } })
    expect(copies.saveCopyBlocks(copy, [...full, mine('p1', 1)])).toBe(true)
    expect(thrown(() => copies.saveCopyBlocks(stale, [...full, mine('p2', 2)])).statusCode).toBe(409)
    expect(copies.getCopy(copy.id).settings.blocks.map((b) => b.id)).toEqual(['p1'])
  })
  it('сохранение тетради читает её после тела запроса: правка из другой вкладки за это время даёт 409', async () => {
    const { id } = setup()
    const version = workbooks.getWorkbook(id).version
    vi.stubGlobal('defineEventHandler', (v: unknown) => v)
    vi.stubGlobal('requireTeacher', () => {})
    vi.stubGlobal('getRouterParam', () => id)
    vi.stubGlobal('broadcastWorkbook', () => {})
    // Пока тело запроса читается, тетрадь сохраняют из другой вкладки
    vi.stubGlobal('readBody', async () => {
      workbooks.saveWorkbookBlocks(workbooks.getWorkbook(id), normalizeBlocks([section, exercise, { ...exercise, id: 'other' }]))
      return { version, blocks: [section] }
    })
    const put = (await import('../../server/api/workbooks/[id]/index.put')).default as unknown as (event: object) => Promise<unknown>
    await expect(put({})).rejects.toMatchObject({ statusCode: 409 })
    expect(workbooks.getBlocks(workbooks.getWorkbook(id)).map((b) => b.id)).toEqual(['s', 'e', 'other'])
  })
})

describe('комнаты', () => {
  it('пассивная вкладка после выхода не получает обновления комнаты', () => {
    const { id, copy } = setup()
    const teacher = peer(id, 'teacher')
    rooms.joinRoom(copy.id, teacher)
    try {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(teacher.context.session)
      rooms.broadcastState(copy.id)
      rooms.sendTo(teacher, { t: 'workbookChanged' })
      expect(teacher.close).toHaveBeenCalledWith(4001, 'unauthorized')
      expect(teacher.sent).toEqual([])
    } finally { rooms.leaveRoom(copy.id, teacher) }
  })
  it('новая ссылка отключает только ученика: панель учителя остаётся открытой', () => {
    const { id, copy } = setup()
    const teacher = peer(id, 'teacher'), student = peer(id, 'student', copy.id)
    rooms.joinRoom(copy.id, teacher); rooms.joinRoom(copy.id, student)
    teacher.context.subscriptions = [copy.id]
    rooms.disconnectStudents(copy.id)
    expect(student.close).toHaveBeenCalledWith(4000, 'deleted')
    expect(teacher.close).not.toHaveBeenCalled()
    expect(teacher.sent.some((m: any) => m.t === 'closed')).toBe(false)
    expect(rooms.isOnline(copy.id, 'teacher')).toBe(true)
    expect(rooms.isOnline(copy.id, 'student')).toBe(false)
    // Удаление копии закрывает и панель учителя
    rooms.closeRoom(copy.id)
    expect(teacher.sent).toContainEqual({ t: 'closed', copyId: copy.id })
    expect(teacher.context.subscriptions).toEqual([])
  })
  it('удаление тетради отключает всех её наблюдателей', () => {
    const { id, copy } = setup()
    const teacher = peer(id, 'teacher'), student = peer(id, 'student', copy.id)
    for (const p of [teacher, student]) presence.watchWorkbook(id, p)
    rooms.joinRoom(copy.id, student)
    presence.closeWorkbook(id)
    expect(student.close).toHaveBeenCalledWith(4000, 'deleted')
    expect(teacher.close).toHaveBeenCalledWith(4000, 'deleted')
    expect(presence.workbookParticipants(id)).toEqual([])
  })
  it('учитель с недействующей сессией отключается при следующем сообщении', async () => {
    const { id, copy } = setup()
    vi.stubGlobal('defineWebSocketHandler', (v: unknown) => v)
    const h = (await import('../../server/routes/_ws')).default as any
    const teacher = peer(id, 'teacher')
    teacher.context.session = 'gone'
    h.message(teacher, { text: () => JSON.stringify({ t: 'subscribe', copies: [copy.id] }) })
    expect(teacher.close).toHaveBeenCalledWith(4001, 'unauthorized')
    expect(teacher.sent).toEqual([])
  })
})

describe('вход', () => {
  it('смена пароля во время проверки прежнего пароля отменяет вход', async () => {
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('getRequestIP', () => 'login-race')
    vi.stubGlobal('readBody', () => ({ password: 'old-password' }))
    setSetting('teacher_password', 'old-hash')
    vi.stubGlobal('verifyPassword', async () => {
      setSetting('teacher_password', 'new-hash')
      return true
    })
    const login = (await import('../../server/api/auth/login.post')).default as unknown as (event: object) => Promise<unknown>
    await expect(login({})).rejects.toMatchObject({ statusCode: 401 })
    expect(db.prepare('SELECT COUNT(*) n FROM sessions').get()).toEqual({ n: 0 })
  })
  it('параллельная смена пароля сохраняет результат первого запроса', async () => {
    vi.stubGlobal('defineEventHandler', (handler: unknown) => handler)
    vi.stubGlobal('requireTeacher', () => {})
    vi.stubGlobal('readBody', () => ({ current: 'old-password', password: 'another-password' }))
    vi.stubGlobal('verifyPassword', async () => true)
    setSetting('teacher_password', 'old-hash')
    vi.stubGlobal('hashPassword', async () => {
      setSetting('teacher_password', 'first-hash')
      return 'second-hash'
    })
    const change = (await import('../../server/api/auth/password.post')).default as unknown as (event: object) => Promise<unknown>
    await expect(change({})).rejects.toMatchObject({ statusCode: 409 })
    expect(getSetting('teacher_password')).toBe('first-hash')
  })
  it('ограничение попыток считается отдельно для каждого IP', () => {
    vi.stubGlobal('getRequestIP', (event: { ip: string }) => event.ip)
    const a = { ip: '203.0.113.1' } as any, b = { ip: '203.0.113.2' } as any
    registerLoginResult(a, false)
    expect(thrown(() => checkLoginThrottle(a)).statusCode).toBe(429)
    expect(() => checkLoginThrottle(b)).not.toThrow()
    registerLoginResult(a, true)
    expect(() => checkLoginThrottle(a)).not.toThrow()
  })
})

describe('импорт', () => {
  it('архив, который распаковывается больше лимита, отклоняется до распаковки', () => {
    const dir = mkdtempSync(join(tmpdir(), 'bomb-'))
    vi.stubGlobal('uploadsDir', () => dir)
    try {
      const zip = zipSync({ 'notebook.json': strToU8('{}') })
      // Размер файла в центральном каталоге архива: смещение 24 от сигнатуры PK\x01\x02
      const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
      let at = zip.length - 22
      at = view.getUint32(at + 16, true)
      view.setUint32(at + 24, MAX_UNPACKED + 1, true)
      expect(thrown(() => importWorkbook(zip)).statusCode).toBe(413)
      expect(readdirSync(dir)).toEqual([])
      expect(db.prepare('SELECT COUNT(*) n FROM workbooks').get()).toEqual({ n: 0 })
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})
