import { describe, expect, it } from 'vitest'
import { addPanel, cornerDrop, dropPanel, gridLayout, gridShape, normalize, panelIds, panelRects, removePanel, replacePanel, resizeSplit, sanitize, type LayoutNode, type Rect } from '../../shared/layout'

const area = (r: Rect) => r.w * r.h
const overlap = (a: Rect, b: Rect) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))
/** Панели покрывают всю комнату и не налезают друг на друга */
function tiles(tree: LayoutNode | null) {
  const rects = Object.values(panelRects(tree).panels)
  expect(rects.reduce((s, r) => s + area(r), 0)).toBeCloseTo(1, 6)
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) expect(overlap(rects[i]!, rects[j]!)).toBeCloseTo(0, 6)
}
function sizesSumToOne(tree: LayoutNode | null) {
  if (!tree || tree.kind === 'panel') return
  expect(tree.sizes.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 6)
  tree.children.forEach(sizesSumToOne)
}
const build = (n: number) => Array.from({ length: n }, (_, i) => String.fromCharCode(97 + i)).reduce<LayoutNode | null>((t, id) => addPanel(t, id), null)

describe('раскладка панелей', () => {
  it('новые панели делят самую большую панель и покрывают всю комнату', () => {
    for (let n = 1; n <= 6; n++) {
      const t = build(n)
      expect(panelIds(t)).toHaveLength(n)
      tiles(t)
      sizesSumToOne(t)
    }
    // две панели на широком экране — рядом, а не друг над другом
    const two = build(2)!
    expect(two.kind === 'split' && two.dir).toBe('row')
  })

  it('закрытая панель отдаёт место соседям, вырожденные группы схлопываются', () => {
    const t = removePanel(build(3), 'b')
    expect(panelIds(t)).toEqual(['a', 'c'])
    tiles(t)
    expect(removePanel(addPanel(null, 'a'), 'a')).toBeNull()
    expect(removePanel(build(2), 'a')).toEqual({ kind: 'panel', id: 'b' })
  })

  it('перенос на сторону другой панели делит её место пополам', () => {
    const t = build(3)
    for (const zone of ['left', 'right', 'top', 'bottom'] as const) {
      const next = dropPanel(t, 'a', 'c', zone)
      tiles(next)
      sizesSumToOne(next)
      const r = panelRects(next).panels, a = r.a!, c = r.c!
      if (zone === 'left') expect(a.x + a.w).toBeCloseTo(c.x)
      if (zone === 'right') expect(c.x + c.w).toBeCloseTo(a.x)
      if (zone === 'top') expect(a.y + a.h).toBeCloseTo(c.y)
      if (zone === 'bottom') expect(c.y + c.h).toBeCloseTo(a.y)
    }
  })

  it('центр — обмен местами, на себя — ничего', () => {
    const t = build(3)
    const swapped = dropPanel(t, 'a', 'c', 'center')
    expect(panelRects(swapped).panels.a).toEqual(panelRects(t).panels.c)
    expect(dropPanel(t, 'a', 'a', 'left')).toEqual(t)
    expect(dropPanel(t, 'a', 'zzz', 'left')).toEqual(t)
  })

  it('край комнаты — на всю высоту или ширину, треть места', () => {
    const t = build(4)
    const left = panelRects(dropPanel(t, 'd', 'root', 'left')).panels.d!
    expect(left).toMatchObject({ x: 0, y: 0, h: 1 }); expect(left.w).toBeCloseTo(1 / 3)
    const bottom = panelRects(dropPanel(t, 'a', 'root', 'bottom')).panels.a!
    expect(bottom.w).toBe(1); expect(bottom.y).toBeCloseTo(2 / 3)
    tiles(dropPanel(t, 'b', 'root', 'top'))
  })

  it('разделитель не делает часть меньше минимума', () => {
    const t = build(2)
    const sizes = (x: LayoutNode | null) => (x && x.kind === 'split' ? x.sizes : [])
    expect(sizes(resizeSplit(t, [], 1, 0.2))[0]).toBeCloseTo(0.7)
    expect(sizes(resizeSplit(t, [], 1, 0.9, 0.2))).toEqual([0.8, 0.2].map((v) => expect.closeTo(v)))
    expect(sizes(resizeSplit(t, [], 1, -0.9, 0.2))[0]).toBeCloseTo(0.2)
  })

  it('normalize сливает вложенные группы одного направления', () => {
    const t = normalize({ kind: 'split', dir: 'row', sizes: [0.5, 0.5], children: [{ kind: 'panel', id: 'a' }, { kind: 'split', dir: 'row', sizes: [0.5, 0.5], children: [{ kind: 'panel', id: 'b' }, { kind: 'panel', id: 'c' }] }] })
    expect(t).toEqual({ kind: 'split', dir: 'row', children: ['a', 'b', 'c'].map((id) => ({ kind: 'panel', id })), sizes: [0.5, 0.25, 0.25] })
  })

  it('замена седьмой панели сохраняет место', () => {
    const t = build(3)
    expect(panelRects(replacePanel(t, 'b', 'x')).panels.x).toEqual(panelRects(t).panels.b)
  })

  it('из браузера принимается только правильное дерево с известными панелями', () => {
    const known = (id: string) => id !== 'gone'
    const stored = { kind: 'split', dir: 'row', sizes: [1, 1, 1], children: [{ kind: 'panel', id: 'a' }, { kind: 'panel', id: 'gone' }, { kind: 'panel', id: 'a' }, { kind: 'bad' }] }
    expect(sanitize(stored, known)).toEqual({ kind: 'panel', id: 'a' })
    expect(sanitize('nonsense', known)).toBeNull()
    expect(panelIds(sanitize(build(6), () => true, 4))).toHaveLength(4)
  })

  it('сетка: 4 панели — 2×2, 5–6 — 3×2, на узком экране по две в ряд', () => {
    expect(gridShape(4)).toEqual({ cols: 2, rows: 2 })
    expect(gridShape(5)).toEqual({ cols: 3, rows: 2 })
    expect(gridShape(6)).toEqual({ cols: 3, rows: 2 })
    expect(gridShape(5, 0.8)).toEqual({ cols: 2, rows: 3 })
    for (let n = 1; n <= 6; n++) tiles(gridLayout(Array.from({ length: n }, (_, i) => String(i))))
    const r = panelRects(gridLayout(['a', 'b', 'c', 'd'])).panels
    expect(r.a).toEqual({ x: 0, y: 0, w: 0.5, h: 0.5 })
    expect(r.d).toEqual({ x: 0.5, y: 0.5, w: 0.5, h: 0.5 })
  })

  it('угол комнаты ставит панель в этот угол сетки', () => {
    const t = gridLayout(['a', 'b', 'c', 'd', 'e'])
    const at = (corner: Parameters<typeof cornerDrop>[2]) => panelRects(cornerDrop(t, 'c', corner)).panels.c!
    expect(at('top-left')).toMatchObject({ x: 0, y: 0 })
    expect(at('top-right').x + at('top-right').w).toBeCloseTo(1)
    expect(at('top-right').y).toBe(0)
    expect(at('bottom-left')).toMatchObject({ x: 0 })
    expect(at('bottom-left').y).toBeCloseTo(0.5)
    expect(at('bottom-right').x + at('bottom-right').w).toBeCloseTo(1)
    expect(at('bottom-right').y + at('bottom-right').h).toBeCloseTo(1)
    tiles(cornerDrop(t, 'a', 'bottom-right'))
    // меньше четырёх панелей — сетки нет, ничего не меняется
    const three = build(3)
    expect(cornerDrop(three, 'a', 'top-left')).toEqual(three)
  })
})
