// Склонение по числу для русского: «1 ученик, 2 ученика, 5 учеников, 21 ученик, 1,5 ученика».
// Формы всегда три: [одна, две–четыре, пять]. Падеж выбирает вызывающий: для «из 5 упражнений» передают родительный.
export type Forms = readonly [one: string, few: string, many: string]

const rules = new Intl.PluralRules('ru-RU')

/** Форма слова для числа n */
export function plural(n: number, forms: Forms): string {
  switch (rules.select(n)) {
    case 'one': return forms[0]
    case 'few': return forms[1]
    case 'many': return forms[2]
    default: return forms[1] // дробные: «1,5 ученика»
  }
}

/** Число и слово: «21 ученик», «3 ученика», «11 учеников» */
export function count(n: number, forms: Forms): string {
  return `${n.toLocaleString('ru-RU')} ${plural(n, forms)}`
}

/** Частые слова сайта, чтобы не повторять тройки форм по коду */
export const WORDS = {
  student: ['ученик', 'ученика', 'учеников'],
  studentGen: ['ученика', 'учеников', 'учеников'],
  exercise: ['упражнение', 'упражнения', 'упражнений'],
  exerciseGen: ['упражнения', 'упражнений', 'упражнений'],
  block: ['блок', 'блока', 'блоков'],
  date: ['дата', 'даты', 'дат'],
  task: ['задание', 'задания', 'заданий'],
  theory: ['блок теории', 'блока теории', 'блоков теории'],
  minute: ['минута', 'минуты', 'минут'],
  minuteAcc: ['минуту', 'минуты', 'минут'],
  hour: ['час', 'часа', 'часов'],
  day: ['день', 'дня', 'дней'],
  week: ['неделю', 'недели', 'недель'],
  month: ['месяц', 'месяца', 'месяцев'],
  year: ['год', 'года', 'лет'],
} as const satisfies Record<string, Forms>

const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR

/**
 * Сколько времени прошло: «только что», «1 минуту назад», «28 минут назад», «2 часа назад», «вчера»,
 * «5 дней назад», «3 недели назад», «2 месяца назад», «год назад». Нет времени — null.
 */
export function timeAgo(at: number | null | undefined, now = Date.now()): string | null {
  if (!at) return null
  const ms = Math.max(0, now - at)
  if (ms < MIN) return 'только что'
  const ago = (n: number, forms: Forms) => (n === 1 ? `${forms[0]} назад` : `${count(n, forms)} назад`)
  if (ms < HOUR) return ago(Math.floor(ms / MIN), WORDS.minuteAcc)
  if (ms < DAY) return ago(Math.floor(ms / HOUR), WORDS.hour)
  const days = Math.floor(ms / DAY)
  if (days === 1) return 'вчера'
  if (days < 7) return ago(days, WORDS.day)
  if (days < 30) return ago(Math.floor(days / 7), WORDS.week)
  if (days < 365) return ago(Math.floor(days / 30), WORDS.month)
  return ago(Math.floor(days / 365), WORDS.year)
}
