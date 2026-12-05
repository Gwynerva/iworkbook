import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync(new URL('../../app/assets/css/main.css', import.meta.url), 'utf8')
function luminance(hex: string) {
  const channels = hex.slice(1).match(/../g)!.map((h) => parseInt(h, 16) / 255).map((c) => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
  return channels[0]! * .2126 + channels[1]! * .7152 + channels[2]! * .0722
}
it.each(['light', 'dark'])('all four highlight colors meet 4.5:1 text contrast in %s mode', (mode) => {
  const rule = css.match(mode === 'dark' ? /:root\.dark\s*\{\s*--hl-yellow:[^}]+}/ : /:root\s*\{\s*--hl-yellow:[^}]+}/)![0]
  const colors = Object.fromEntries([...rule.matchAll(/--hl-(\w+):\s*(#[\da-f]{6})/g)].map((m) => [m[1], m[2]!]))
  const ink = luminance(colors.ink!)
  for (const color of ['yellow', 'green', 'blue', 'pink']) {
    const background = luminance(colors[color]!)
    expect((Math.max(ink, background) + .05) / (Math.min(ink, background) + .05)).toBeGreaterThanOrEqual(4.5)
  }
})
