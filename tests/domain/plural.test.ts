import { describe, expect, it } from 'vitest'
import { count, plural, timeAgo, WORDS } from '../../shared/plural'

describe('склонение по числу', () => {
  it('ученик', () => {
    const got = [0, 1, 2, 4, 5, 11, 12, 14, 21, 22, 25, 101, 111, 112].map((n) => count(n, WORDS.student))
    expect(got).toEqual(['0 учеников', '1 ученик', '2 ученика', '4 ученика', '5 учеников', '11 учеников', '12 учеников', '14 учеников', '21 ученик', '22 ученика', '25 учеников', '101 ученик', '111 учеников', '112 учеников'])
  })
  it('дробные числа берут форму «две–четыре»', () => {
    expect(plural(1.5, WORDS.student)).toBe('ученика')
  })
  it('родительный падеж после «из»', () => {
    expect(`из ${count(1, WORDS.exerciseGen)}`).toBe('из 1 упражнения')
    expect(`из ${count(5, WORDS.exerciseGen)}`).toBe('из 5 упражнений')
    expect(`тетради ${count(2, WORDS.studentGen)}`).toBe('тетради 2 учеников')
    expect(`тетради ${count(21, WORDS.studentGen)}`).toBe('тетради 21 ученика')
  })
  it('большие числа с разделителем разрядов', () => {
    expect(count(1000, WORDS.block).replace(/\s/g, ' ')).toBe('1 000 блоков')
  })
})

describe('сколько времени прошло', () => {
  const now = Date.UTC(2026, 10, 11, 12)
  const MIN = 60_000, H = 60 * MIN, D = 24 * H
  it('по порогам', () => {
    expect(timeAgo(now - 59_000, now)).toBe('только что')
    expect(timeAgo(now - MIN, now)).toBe('минуту назад')
    expect(timeAgo(now - 2 * MIN, now)).toBe('2 минуты назад')
    expect(timeAgo(now - 28 * MIN, now)).toBe('28 минут назад')
    expect(timeAgo(now - 21 * MIN, now)).toBe('21 минуту назад')
    expect(timeAgo(now - 59 * MIN, now)).toBe('59 минут назад')
    expect(timeAgo(now - H, now)).toBe('час назад')
    expect(timeAgo(now - 3 * H, now)).toBe('3 часа назад')
    expect(timeAgo(now - 23 * H, now)).toBe('23 часа назад')
    expect(timeAgo(now - D, now)).toBe('вчера')
    expect(timeAgo(now - 6 * D, now)).toBe('6 дней назад')
    expect(timeAgo(now - 7 * D, now)).toBe('неделю назад')
    expect(timeAgo(now - 21 * D, now)).toBe('3 недели назад')
    expect(timeAgo(now - 65 * D, now)).toBe('2 месяца назад')
    expect(timeAgo(now - 400 * D, now)).toBe('год назад')
  })
  it('нет данных — null; время из будущего — «только что»', () => {
    expect(timeAgo(null, now)).toBeNull()
    expect(timeAgo(now + 5000, now)).toBe('только что')
  })
})
