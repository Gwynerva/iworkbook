import { plural, WORDS } from './plural'
import type { HomeworkItem } from './types'

/** Дата занятия хранится строкой «ГГГГ-ММ-ДД»: без часового пояса, сравнивается как строка. */
export function isDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value
}

/** Сегодняшняя дата по часам того, кто смотрит (браузер) или считает сводку (сервер). */
export function localDate(now = new Date()) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`
}

export interface HomeworkGroup {
  /** Название подраздела; пустое — задания без подраздела */
  title: string
  items: HomeworkItem[]
}
export interface HomeworkDate {
  due: string | null
  groups: HomeworkGroup[]
  total: number
  done: number
}

/** Подраздел задания: своё название учителя, иначе раздел тетради, из которого взят блок. */
export function groupTitle(h: HomeworkItem) {
  return h.group?.trim() || h.section || ''
}

function byDate(items: HomeworkItem[], due: string | null): HomeworkDate {
  const groups: HomeworkGroup[] = []
  for (const h of items) {
    const title = groupTitle(h)
    let group = groups.find((g) => g.title === title)
    if (!group) groups.push((group = { title, items: [] }))
    group.items.push(h)
  }
  return { due, groups, total: items.length, done: items.filter((h) => h.done).length }
}

/**
 * Раскладка вкладки ДЗ: предстоящие даты (ближайшая первой), задания без даты, прошедшие (свежая первой).
 * Порядок подразделов и заданий внутри даты — порядок списка: его задаёт учитель перетаскиванием.
 */
export function arrangeHomework(items: HomeworkItem[], today: string) {
  const dates = [...new Set(items.map((h) => h.due).filter((d): d is string => !!d))].sort()
  const section = (due: string | null) => byDate(items.filter((h) => (h.due ?? null) === due), due)
  const undated = items.some((h) => !h.due) ? section(null) : null
  return {
    upcoming: dates.filter((d) => d >= today).map(section),
    undated,
    past: dates.filter((d) => d < today).reverse().map(section),
  }
}

/** Счётчик «ДЗ · N»: несделанное на ближайшую дату, просроченное и без даты. Заданное дальше не считается. */
export function homeworkPending(items: HomeworkItem[], today: string) {
  const nearest = items.map((h) => h.due).filter((d): d is string => !!d && d >= today).sort()[0]
  return items.filter((h) => !h.done && (!h.due || h.due < today || h.due === nearest)).length
}


const utc = (date: string) => new Date(`${date}T00:00:00Z`)

/** «Пятница, 13 ноября» */
export function dateTitle(due: string) {
  const s = utc(due).toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  return s.charAt(0).toLocaleUpperCase('ru') + s.slice(1)
}

/** «Пт, 13 нояб.» — для кнопок и плашек */
export function dateShort(due: string) {
  const s = utc(due).toLocaleDateString('ru-RU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' })
  return s.charAt(0).toLocaleUpperCase('ru') + s.slice(1)
}

/** «сегодня», «завтра», «через 3 дня», «2 дня назад» */
export function dateRelative(due: string, today: string) {
  const days = Math.round((utc(due).getTime() - utc(today).getTime()) / 864e5)
  if (days === 0) return 'сегодня'
  if (days === 1) return 'завтра'
  if (days === -1) return 'вчера'
  const n = Math.abs(days), word = plural(n, WORDS.day)
  return days > 0 ? `через ${n} ${word}` : `${n} ${word} назад`
}
