import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { STUDENT_COLORS, activityLabel, distinctColors, isStudentColor, minHueGap, pickStudentColor, studentStyle } from '../../shared/students'
// @ts-expect-error — сборочный скрипт без типов
import { build } from '../../scripts/build-accents.mjs'

function luminance(hex: string) { const a = hex.slice(1).match(/../g)!.map((c) => parseInt(c, 16) / 255).map((c) => (c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)); return a[0]! * .2126 + a[1]! * .7152 + a[2]! * .0722 }
const contrast = (a: string, b: string) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05) }

describe('цвета учеников', () => {
  it('сгенерированный файл совпадает со скриптом', () => {
    expect(build().studentTs).toBe(readFileSync(new URL('../../shared/studentColors.generated.ts', import.meta.url), 'utf8'))
  })
  it('имя читается в обеих темах: контраст не ниже 4.5', () => {
    expect(STUDENT_COLORS).toHaveLength(16)
    for (const c of STUDENT_COLORS) {
      expect(contrast(c.light, '#ffffff'), c.id).toBeGreaterThanOrEqual(4.5)
      expect(contrast(c.light, '#f3edf7'), c.id).toBeGreaterThanOrEqual(4.5)
      expect(contrast(c.dark, '#141218'), c.id).toBeGreaterThanOrEqual(4.5)
      expect(contrast(c.dark, '#2b2930'), c.id).toBeGreaterThanOrEqual(4.5)
    }
  })
  it('оттенки разнесены по кругу', () => {
    const hues = STUDENT_COLORS.map((c) => c.hue).sort((a, b) => a - b)
    for (let i = 1; i < hues.length; i++) expect(hues[i]! - hues[i - 1]!).toBeGreaterThanOrEqual(15)
  })
  it('16 учеников получают 16 разных цветов, следующий повторяет самый редкий', () => {
    const used: string[] = []
    for (let i = 0; i < 16; i++) used.push(pickStudentColor(used))
    expect(new Set(used).size).toBe(16)
    const next = pickStudentColor(used)
    expect(STUDENT_COLORS.map((c) => c.id)).toContain(next)
    used.push(next)
    expect(pickStudentColor(used)).not.toBe(next)
  })
  it('второй ученик получает цвет, далёкий от первого', () => {
    const first = pickStudentColor([])
    const second = pickStudentColor([first])
    const hue = (id: string) => STUDENT_COLORS.find((c) => c.id === id)!.hue
    const gap = Math.abs(hue(first) - hue(second)) % 360
    expect(Math.min(gap, 360 - gap)).toBeGreaterThanOrEqual(150)
  })
  it('стиль по сохранённому цвету; неизвестный — запасной по id, всегда тот же', () => {
    const red = STUDENT_COLORS.find((c) => c.id === 'red')!
    expect(studentStyle('red')).toEqual({ '--student-light': red.light, '--student-dark': red.dark })
    expect(studentStyle(null, 'same-id')).toEqual(studentStyle(undefined, 'same-id'))
    expect(isStudentColor('red')).toBe(true)
    expect(isStudentColor('nope')).toBe(false)
  })
})

it('подпись активности — сколько времени прошло или «Данных активности нет»', () => {
  const now = 100_000_000
  expect(activityLabel(null, now)).toBe('Данных активности нет')
  expect(activityLabel(now + 1000, now)).toBe('только что')
  expect(activityLabel(now - 300_000, now)).toBe('5 минут назад')
  expect(activityLabel(now - 7_200_000, now)).toBe('2 часа назад')
})

describe('цвета учеников на занятии', () => {
  const hue = (id: string) => STUDENT_COLORS.find((c) => c.id === id)!.hue
  const gap = (a: string, b: string) => { const d = Math.abs(hue(a) - hue(b)) % 360; return Math.min(d, 360 - d) }
  it('2–6 учеников получают попарно далёкие цвета, даже если сохранённые похожи', () => {
    for (let n = 2; n <= 6; n++) {
      const ids = Array.from({ length: n }, (_, i) => `s${i}`)
      // все сохранённые цвета одинаковые — худший случай
      const colors = distinctColors(ids, Object.fromEntries(ids.map((id) => [id, 'blue'])))
      const values = ids.map((id) => colors[id]!)
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expect(gap(values[i]!, values[j]!), `${n}: ${values[i]} / ${values[j]}`).toBeGreaterThanOrEqual(minHueGap(n))
    }
  })
  it('подключение ещё одного не перекрашивает тех, кто уже был', () => {
    const first = distinctColors(['a', 'b'], { a: 'red', b: 'teal' })
    const next = distinctColors(['a', 'b', 'c'], { a: 'red', b: 'teal', c: 'coral' }, first)
    expect(next.a).toBe(first.a)
    expect(next.b).toBe(first.b)
    expect(gap(next.c!, 'red')).toBeGreaterThanOrEqual(minHueGap(3))
  })
  it('сохранённый цвет используется, когда он и так далёк от остальных', () => {
    expect(distinctColors(['a', 'b'], { a: 'red', b: 'teal' })).toEqual({ a: 'red', b: 'teal' })
  })
})
