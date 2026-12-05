export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const { current, password } = bodyObject<{ current: unknown; password: unknown }>(await readBody(event))
  const stored = getSetting('teacher_password')!
  if (typeof current !== 'string' || current.length > 1024 || !(await verifyPassword(current, stored))) throw httpError(403, 'Текущий пароль неверный')
  setSetting('teacher_password', await hashPassword(passwordInput(password)))
  // Старый пароль больше не открывает ни одной сессии: остаётся только текущая вкладка
  endAllSessions()
  startSession(event)
  return { ok: true }
})
