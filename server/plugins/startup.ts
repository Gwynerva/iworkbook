import { writeFileSync } from 'node:fs'

// При старте: открыть БД и, если пароль учителя ещё не задан,
// показать код первой установки в логе и в файле data/setup-code.txt (удаляется после установки).
export default defineNitroPlugin(() => {
  useDb()
  const presenceTimer = setInterval(expirePresence, 5000)
  presenceTimer.unref()
  if (isSetupDone()) return
  writeFileSync(setupCodeFile(), `${setupCode()}\n`)
  console.log(`[setup] Пароль учителя не задан. Код первой установки: ${setupCode()} (он же в ${setupCodeFile()})`)
})
