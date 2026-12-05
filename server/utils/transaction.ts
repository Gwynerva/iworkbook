import type { DatabaseSync } from 'node:sqlite'
let sequence = 0
/** Вложенная транзакция на SAVEPOINT: внутри внешней откатывает только свою часть. */
export function transaction<T>(db: DatabaseSync, work: () => T): T {
  const name = `work_${++sequence}`
  db.exec(`SAVEPOINT ${name}`)
  try { const result = work(); db.exec(`RELEASE ${name}`); return result }
  catch (error) { db.exec(`ROLLBACK TO ${name}; RELEASE ${name}`); throw error }
}
