export default defineEventHandler(async (event) => {
  checkLoginThrottle(event)
  const { password } = bodyObject<{ password: unknown }>(await readBody(event))
  const stored = getSetting('teacher_password')
  const ok = !!stored && typeof password === 'string' && password.length > 0 && password.length <= 1024 && (await verifyPassword(password, stored))
  const current = ok && getSetting('teacher_password') === stored
  registerLoginResult(event, current)
  if (!current) throw httpError(401, 'Неверный пароль')
  startSession(event)
  return { ok: true }
})
