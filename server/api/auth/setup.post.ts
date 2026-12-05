import { rmSync } from 'node:fs'

export default defineEventHandler(async (event) => {
  if (isSetupDone()) throw httpError(409, 'Пароль уже задан')
  checkLoginThrottle(event)
  const { code, password, name } = bodyObject<{ code: unknown; password: unknown; name: unknown }>(await readBody(event))
  // Пока читалось тело, установку мог завершить другой запрос
  if (isSetupDone()) throw httpError(409, 'Пароль уже задан')
  const ok = typeof code === 'string' && code.trim() === setupCode()
  registerLoginResult(event, ok)
  if (!ok) throw httpError(403, 'Неверный код установки')
  const teacher = teacherNameInput(name)
  const hash = await hashPassword(passwordInput(password))
  if (isSetupDone()) throw httpError(409, 'Пароль уже задан')
  setSetting('teacher_name', teacher)
  setSetting('teacher_password', hash)
  rmSync(setupCodeFile(), { force: true })
  startSession(event)
  return { ok: true }
})
