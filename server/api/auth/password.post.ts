import { transaction } from '../../utils/transaction'

export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const { current, password } = bodyObject<{ current: unknown; password: unknown }>(await readBody(event))
  const stored = getSetting('teacher_password')!
  if (typeof current !== 'string' || current.length > 1024 || !(await verifyPassword(current, stored))) throw httpError(403, 'Текущий пароль неверный')
  const next = await hashPassword(passwordInput(password))
  transaction(useDb(), () => {
    requireTeacher(event)
    if (getSetting('teacher_password') !== stored) throw httpError(409, 'Пароль уже изменён')
    setSetting('teacher_password', next)
    endAllSessions()
    startSession(event)
  })
  return { ok: true }
})
