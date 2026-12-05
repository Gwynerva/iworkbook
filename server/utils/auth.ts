import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { join } from 'node:path'
import { promisify } from 'node:util'
import type { H3Event } from 'h3'
import { httpError } from './errors'

const scryptAsync = promisify(scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>

const COOKIE = 'sid'
const SESSION_DAYS = 60

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16)
  const hash = await scryptAsync(password, salt, 64)
  return `scrypt:${salt.toString('hex')}:${hash.toString('hex')}`
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [, saltHex, hashHex] = stored.split(':')
  if (!saltHex || !hashHex) return false
  const expected = Buffer.from(hashHex, 'hex')
  const actual = await scryptAsync(password, Buffer.from(saltHex, 'hex'), expected.length)
  return timingSafeEqual(actual, expected)
}

let generatedSetupCode = ''

export function setupCodeFile(): string {
  return join(dataDir(), 'setup-code.txt')
}

// Код первой установки: из NUXT_SETUP_CODE или случайный на время работы процесса.
export function setupCode(): string {
  const fromEnv = useRuntimeConfig().setupCode
  if (fromEnv) return fromEnv
  generatedSetupCode ||= randomBytes(4).toString('hex')
  return generatedSetupCode
}

export function isSetupDone(): boolean {
  return getSetting('teacher_password') !== undefined
}

/** Проверенное имя учителя из запроса. */
export function teacherNameInput(name: unknown): string {
  const value = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : ''
  if (!value || value.length > 80) throw httpError(400, 'Укажите имя учителя (до 80 символов)')
  return value
}

function sha256(s: string) {
  return createHash('sha256').update(s).digest('hex')
}

export function startSession(event: H3Event) {
  const token = randomBytes(32).toString('base64url')
  const now = Date.now()
  const expires = now + SESSION_DAYS * 24 * 3600 * 1000
  const db = useDb()
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now)
  db.prepare('INSERT INTO sessions (token_hash, created_at, expires_at) VALUES (?, ?, ?)').run(sha256(token), now, expires)
  setCookie(event, COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: !import.meta.dev,
    path: '/',
    maxAge: SESSION_DAYS * 24 * 3600,
  })
}

export function endSession(event: H3Event) {
  const token = getCookie(event, COOKIE)
  if (token) useDb().prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token))
  deleteCookie(event, COOKIE, { path: '/' })
}

/** Выйти на всех устройствах: после смены пароля старые сессии недействительны */
export function endAllSessions() {
  useDb().prepare('DELETE FROM sessions').run()
}

export function isTeacher(event: H3Event): boolean {
  return isSession(sessionOf(getCookie(event, COOKIE)))
}

/** Для WebSocket: там вместо события только заголовок Cookie. Возвращает сессию учителя, если она действует */
export function teacherSession(header: string | null): string | undefined {
  const pair = header
    ?.split(';')
    .map((s) => s.trim())
    .find((s) => s.startsWith(`${COOKIE}=`))
  if (!pair) return undefined
  let token: string
  try { token = decodeURIComponent(pair.slice(COOKIE.length + 1)) } catch { return undefined }
  const session = sessionOf(token)
  return isSession(session) ? session : undefined
}

function sessionOf(token: string | undefined) {
  return token ? sha256(token) : undefined
}

/** Действует ли сессия (по хешу токена): одна выборка по ключу, её WebSocket повторяет на каждое сообщение учителя */
export function isSession(session: string | undefined): boolean {
  if (!session) return false
  const row = useDb().prepare('SELECT expires_at FROM sessions WHERE token_hash = ?').get(session) as { expires_at: number } | undefined
  return !!row && row.expires_at > Date.now()
}

export function requireTeacher(event: H3Event) {
  if (!isTeacher(event)) throw httpError(401, 'Нужно войти')
}

// Защита от подбора пароля, отдельно для каждого IP: не чаще одной неудачной попытки в секунду,
// после 10 неудач подряд — пауза минута. Давно не пытавшиеся адреса забываются.
const LOGIN_FAILURES = 10
const FORGET_AFTER = 10 * 60_000
const attempts = new Map<string, { failures: number; blockedUntil: number; at: number }>()

function clientKey(event: H3Event) {
  return getRequestIP(event, { xForwardedFor: true }) ?? 'unknown'
}

export function checkLoginThrottle(event: H3Event) {
  if (Date.now() < (attempts.get(clientKey(event))?.blockedUntil ?? 0)) throw httpError(429, 'Слишком много попыток, подождите минуту')
}

export function registerLoginResult(event: H3Event, ok: boolean) {
  const key = clientKey(event), now = Date.now()
  for (const [k, a] of attempts) if (now - a.at > FORGET_AFTER) attempts.delete(k)
  if (ok) {
    attempts.delete(key)
    return
  }
  const a = attempts.get(key) ?? { failures: 0, blockedUntil: 0, at: now }
  a.failures++
  a.at = now
  a.blockedUntil = now + (a.failures >= LOGIN_FAILURES ? 60_000 : 1_000)
  if (a.failures >= LOGIN_FAILURES) a.failures = 0
  attempts.set(key, a)
}
