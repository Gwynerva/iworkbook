import type { Verdict } from '#shared/exercise'

/** Единые подписи проверки: зелёный — верно, жёлтый — не указано, красный — неверно */
export const VERDICT_LABELS: Record<Verdict, string> = { ok: 'Верно', empty: 'Не указано', bad: 'Неверно' }

/** CSS-класс поля по вердикту */
export function verdictClass(v: Verdict | undefined) {
  return v ? `v-${v}` : ''
}

export { expectedText } from '#shared/exercise'
