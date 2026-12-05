import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { ACCENTS } from '../../shared/accents.generated'
// @ts-expect-error — сборочный скрипт без типов
import { build } from '../../scripts/build-accents.mjs'

const cssUrl = new URL('../../app/assets/css/accents.generated.css', import.meta.url)
const css = readFileSync(cssUrl, 'utf8')

function luminance(hex: string) {
  const channels = hex.slice(1).match(/../g)!.map((h) => parseInt(h, 16) / 255).map((c) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
  return channels[0]! * .2126 + channels[1]! * .7152 + channels[2]! * .0722
}
function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)]
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05)
}
function roles(id: string, dark: boolean) {
  const rule = css.split('\n').find((line) => line.trim().startsWith(`:root${dark ? '.dark' : ''}[data-accent="${id}"]`))!
  return Object.fromEntries([...rule.matchAll(/--md-([\w-]+):(#[\da-f]{6})/g)].map((m) => [m[1]!, m[2]!]))
}
/** HSL: оттенок 0–360, насыщенность и светлота 0–1 */
function hsl(hex: string) {
  const [r, g, b] = hex.slice(1).match(/../g)!.map((h) => parseInt(h, 16) / 255) as [number, number, number]
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2
  const h = d === 0 ? 0 : max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { hue: (h * 60 + 360) % 360, sat: d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1)), light: l }
}
// Насыщенные цвета в этих диапазонах путаются с проверкой ответов: красный — «неверно»,
// янтарный и жёлтый — «не указано», зелёный и изумрудный — «верно».
const FORBIDDEN = [
  { name: 'red', from: 340, to: 20 },
  { name: 'yellow', from: 35, to: 70 },
  { name: 'green', from: 85, to: 170 },
]
const inBand = (h: number, b: { from: number; to: number }) => (b.from <= b.to ? h >= b.from && h <= b.to : h >= b.from || h <= b.to)

// Текст поверх фона: [текст, фон]
const PAIRS = [
  ['on-primary', 'primary'], ['on-primary-container', 'primary-container'],
  ['on-secondary', 'secondary'], ['on-secondary-container', 'secondary-container'],
  ['on-tertiary', 'tertiary'], ['on-tertiary-container', 'tertiary-container'],
  ['on-surface', 'surface'], ['on-surface', 'surface-container-highest'],
  ['on-surface-variant', 'surface-container-high'],
  ['primary', 'surface'], ['primary', 'surface-container-high'],
  ['inverse-on-surface', 'inverse-surface'],
] as const

describe('accent palette', () => {
  it('generated files are up to date with the generator', () => {
    expect(build().css).toBe(css)
    expect(build().ts).toBe(readFileSync(new URL('../../shared/accents.generated.ts', import.meta.url), 'utf8'))
  })

  it('has no outright red, green or yellow: those mark wrong, right and missing answers', () => {
    // Приглушённые соседние тона (оливковый, коричневый, терракота, шалфей) разрешены — у них низкая насыщенность
    for (const accent of ACCENTS) {
      const { hue, sat } = hsl(accent.swatch)
      const band = FORBIDDEN.find((b) => inBand(hue, b))
      expect(!band || sat < 0.5, `${accent.id}: hue ${Math.round(hue)}, saturation ${sat.toFixed(2)} — too close to ${band?.name}`).toBe(true)
    }
  })

  it('swatches are distinct enough to tell apart', () => {
    const all = ACCENTS.map((a) => ({ id: a.id, ...hsl(a.swatch) }))
    for (const [i, a] of all.entries()) for (const b of all.slice(i + 1)) {
      const dh = Math.min(Math.abs(a.hue - b.hue), 360 - Math.abs(a.hue - b.hue))
      // соседние по оттенку должны заметно отличаться насыщенностью или светлотой (кофейный и терракота)
      expect(dh >= 8 || Math.abs(a.sat - b.sat) >= 0.25 || Math.abs(a.light - b.light) >= 0.15, `${a.id} vs ${b.id}`).toBe(true)
    }
  })

  for (const accent of ACCENTS) {
    it.each(['light', 'dark'])(`${accent.id}: text roles meet 4.5:1 in %s mode`, (mode) => {
      const r = roles(accent.id, mode === 'dark')
      for (const [ink, bg] of PAIRS) {
        expect(contrast(r[ink]!, r[bg]!), `${ink} on ${bg}`).toBeGreaterThanOrEqual(4.5)
      }
    })
  }
})
