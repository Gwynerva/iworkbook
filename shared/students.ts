// Ученики: цвет (различение учеников между собой), инициалы, ссылка для входа и подписи активности и присутствия.
import { STUDENT_COLORS, STUDENT_COLOR_IDS } from './studentColors.generated'
import { timeAgo } from './plural'

export { STUDENT_COLORS }
export type { StudentColorId } from './studentColors.generated'

export function isStudentColor(id: unknown): id is string {
  return typeof id === 'string' && STUDENT_COLOR_IDS.includes(id)
}

const hueOf = (id: string) => STUDENT_COLORS.find((c) => c.id === id)?.hue ?? 0
const hueGap = (a: number, b: number) => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d) }

/**
 * Цвет для нового ученика: самый редкий среди уже выданных в этой тетради, а из равных — самый далёкий
 * по оттенку от занятых. Так до 16 учеников одной тетради получают разные и непохожие цвета.
 */
export function pickStudentColor(used: readonly string[]): string {
  const counts = new Map<string, number>(STUDENT_COLORS.map((c) => [c.id, 0]))
  for (const id of used) if (counts.has(id)) counts.set(id, counts.get(id)! + 1)
  const fewest = Math.min(...counts.values())
  const candidates = STUDENT_COLORS.filter((c) => counts.get(c.id) === fewest)
  if (!used.length) return candidates[0]!.id
  const distance = (hue: number) => Math.min(...used.map((u) => hueGap(hue, hueOf(u))))
  return candidates.reduce((best, c) => (distance(c.hue) > distance(best.hue) ? c : best)).id
}

/** Минимальный разрыв оттенков между n учениками, чтобы цвета читались как разные */
export function minHueGap(n: number) { return Math.min(60, 240 / Math.max(1, n)) }

/**
 * Цвета для учеников, которые сейчас на занятии (в сети или с открытой панелью): попарно далёкие по оттенку.
 * Устойчиво: уже выданный в этом занятии цвет (current) остаётся, если он всё ещё далёк от остальных;
 * иначе — сохранённый цвет ученика (stored), если подходит; иначе — самый далёкий свободный.
 * Поэтому подключение нового ученика не перекрашивает тех, кто уже был.
 */
export function distinctColors(ids: readonly string[], stored: Record<string, string | undefined>, current: Record<string, string | undefined> = {}) {
  const gap = minHueGap(ids.length)
  const result: Record<string, string> = {}
  const fits = (color: string | undefined) => !!color && isStudentColor(color) && Object.values(result).every((c) => hueGap(hueOf(c), hueOf(color)) >= gap)
  // сначала те, у кого цвет уже есть в этом занятии, — их не трогаем
  const order = [...ids].sort((a, b) => Number(!current[a]) - Number(!current[b]))
  for (const id of order) {
    if (fits(current[id])) result[id] = current[id]!
    else if (fits(stored[id])) result[id] = stored[id]!
    else {
      const taken = Object.values(result)
      const free = STUDENT_COLORS.filter((c) => !taken.includes(c.id))
      const distance = (hue: number) => (taken.length ? Math.min(...taken.map((t) => hueGap(hue, hueOf(t)))) : 360)
      result[id] = free.reduce((best, c) => (distance(c.hue) > distance(best.hue) ? c : best), free[0] ?? STUDENT_COLORS[0]!).id
    }
  }
  return result
}

/** CSS-переменные цвета ученика; без сохранённого цвета — запасной по id, чтобы элемент не остался серым */
export function studentStyle(color: string | null | undefined, fallbackId = '') {
  let c = STUDENT_COLORS.find((x) => x.id === color)
  if (!c) {
    let hash = 0
    for (const ch of fallbackId) hash = (Math.imul(hash, 31) + ch.codePointAt(0)!) | 0
    c = STUDENT_COLORS[(hash >>> 0) % STUDENT_COLORS.length]!
  }
  return { '--student-light': c.light, '--student-dark': c.dark }
}

/** «28 минут назад», «вчера»; нет данных — «Данных активности нет» */
export function activityLabel(at: number | null | undefined, now = Date.now()) {
  return timeAgo(at, now) ?? 'Данных активности нет'
}
export function activityTitle(at: number | null | undefined) {
  return at ? `Последняя активность: ${new Date(at).toLocaleString('ru-RU')}` : 'Время активности неизвестно'
}

/** Инициалы для аватара: первые буквы двух первых слов; пустое имя — «?» */
export function initials(name: string) {
  return name.trim().split(/\s+/).filter(Boolean).slice(0, 2).map((w) => [...w][0]!).join('').toUpperCase() || '?'
}

/** Ссылка, по которой ученик входит в свою тетрадь без пароля */
export function studentLink(code: string, origin: string) {
  return `${origin}/s/${code}`
}

/** Присутствие ученика: 'active' | 'idle' — в сети; undefined — нет; null — ещё неизвестно */
export type Presence = 'active' | 'idle' | undefined | null
export function presenceText(presence: Presence) {
  if (presence === null) return 'Проверяем подключение'
  return presence === 'active' ? 'В сети · вкладка активна' : presence === 'idle' ? 'В сети · вкладка неактивна' : 'Не в сети'
}
