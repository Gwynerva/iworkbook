import { describe, expect, it } from 'vitest'
import { arrangeHomework, dateRelative, dateShort, dateTitle, homeworkPending, isDate, localDate } from '../../shared/homework'
import type { HomeworkItem } from '../../shared/types'

let n = 0
const item = (due: string | null, extra: Partial<HomeworkItem> = {}): HomeworkItem => ({ id: `h${++n}`, blockId: 'b@1', rev: 1, due, done: false, addedAt: n, ...extra })
const today = '2026-11-10'

describe('даты домашнего задания', () => {
  it('принимает только настоящие даты в виде ГГГГ-ММ-ДД', () => {
    expect(isDate('2026-11-13')).toBe(true)
    for (const bad of ['2026-02-30', '13.11.2026', '2026-11-13T00:00', '', null, 20261113]) expect(isDate(bad)).toBe(false)
  })
  it('берёт сегодняшний день по местным часам', () => {
    expect(localDate(new Date(2026, 10, 10, 23, 59))).toBe('2026-11-10')
    expect(localDate(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05')
  })
  it('подписывает дату и её близость по-русски', () => {
    expect(dateTitle('2026-11-13')).toBe('Пятница, 13 ноября')
    expect(dateShort('2026-11-13')).toMatch(/^Пт, 13 нояб/)
    expect(['2026-11-10', '2026-11-11', '2026-11-13', '2026-11-15', '2026-12-01', '2026-11-09', '2026-11-08'].map((d) => dateRelative(d, today)))
      .toEqual(['сегодня', 'завтра', 'через 3 дня', 'через 5 дней', 'через 21 день', 'вчера', '2 дня назад'])
  })
})

describe('раскладка вкладки ДЗ', () => {
  it('ставит ближайшую дату первой, прошедшие — отдельно, свежая сверху, без даты — отдельно', () => {
    const list = [item('2026-11-17'), item('2026-11-03'), item('2026-11-13'), item(null), item('2026-11-06'), item('2026-11-10')]
    const { upcoming, undated, past } = arrangeHomework(list, today)
    expect(upcoming.map((d) => d.due)).toEqual(['2026-11-10', '2026-11-13', '2026-11-17'])
    expect(past.map((d) => d.due)).toEqual(['2026-11-06', '2026-11-03'])
    expect(undated).toMatchObject({ due: null, total: 1 })
    expect(arrangeHomework([item('2026-11-13')], today).undated).toBeNull()
  })
  it('группирует по своему подразделу, иначе по разделу тетради, в порядке списка', () => {
    const a = item('2026-11-13', { section: 'СПП' }), b = item('2026-11-13', { section: 'Вводные', group: 'Карточки' })
    const c = item('2026-11-13', { section: 'СПП', done: true }), d = item('2026-11-13', { blockId: '', text: 'Скриншот' }), e = item('2026-11-13', { section: 'Орфография', group: ' Карточки ' })
    const [date] = arrangeHomework([a, b, c, d, e], today).upcoming
    expect(date!.groups.map((g) => [g.title, g.items.map((h) => h.id)])).toEqual([['СПП', [a.id, c.id]], ['Карточки', [b.id, e.id]], ['', [d.id]]])
    expect(date).toMatchObject({ total: 5, done: 1 })
  })
  it('счётчик считает несделанное к ближайшей дате, просроченное и без даты, но не заданное дальше', () => {
    const list = [item('2026-11-13'), item('2026-11-13', { done: true }), item('2026-11-17'), item('2026-11-06'), item('2026-11-06', { done: true }), item(null)]
    expect(homeworkPending(list, today)).toBe(3)
    expect(homeworkPending([item('2026-11-13', { done: true }), item('2026-11-17')], today)).toBe(0)
    expect(homeworkPending([item('2026-11-17')], '2026-11-14')).toBe(1)
    expect(homeworkPending([], today)).toBe(0)
  })
})
