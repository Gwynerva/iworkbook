import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'

const directory = mkdtempSync(join(tmpdir(), 'iworkbook-playground-'))
const code = randomUUID()
Object.assign(process.env, {
  NUXT_DATA_DIR: directory,
  NUXT_SETUP_CODE: code,
  NITRO_HOST: '127.0.0.1',
  NITRO_PORT: '3100',
})
process.on('exit', () => {
  try { rmSync(directory, { recursive: true, force: true }) }
  catch { console.warn('Временные данные остались в', directory) }
})
console.log('Откройте http://127.0.0.1:3100/login. Код установки:', code)
await import('../.output/server/index.mjs')
