// Раскладка панелей комнаты занятия: дерево делений, как у разделённого редактора.
// Панель — лист; группа делит своё место на части по горизонтали (row) или вертикали (column).
// Все функции чистые и не меняют переданное дерево.

export type LayoutNode =
  | { kind: 'panel'; id: string }
  | { kind: 'split'; dir: 'row' | 'column'; children: LayoutNode[]; sizes: number[] }
export type Zone = 'left' | 'right' | 'top' | 'bottom' | 'center'
/** Прямоугольник в долях комнаты (0…1) */
export interface Rect { x: number; y: number; w: number; h: number }
export interface Separator { path: number[]; index: number; dir: 'row' | 'column'; rect: Rect; extent: Rect }

const panel = (id: string): LayoutNode => ({ kind: 'panel', id })
const split = (dir: 'row' | 'column', children: LayoutNode[], sizes: number[]): LayoutNode => ({ kind: 'split', dir, children, sizes })
const sum = (a: number[]) => a.reduce((s, v) => s + v, 0)
const scale = (a: number[]) => { const t = sum(a) || 1; return a.map((v) => v / t) }

export function panelIds(tree: LayoutNode | null): string[] {
  if (!tree) return []
  return tree.kind === 'panel' ? [tree.id] : tree.children.flatMap(panelIds)
}

/** Одиночные группы разворачиваются, вложенные группы того же направления сливаются, доли в сумме дают 1 */
export function normalize(tree: LayoutNode | null): LayoutNode | null {
  if (!tree || tree.kind === 'panel') return tree
  const children: LayoutNode[] = [], sizes: number[] = []
  tree.children.forEach((c, i) => {
    const n = normalize(c), s = tree.sizes[i] ?? 1 / tree.children.length
    if (!n) return
    if (n.kind === 'split' && n.dir === tree.dir) n.children.forEach((cc, j) => { children.push(cc); sizes.push(s * n.sizes[j]!) })
    else { children.push(n); sizes.push(s) }
  })
  if (!children.length) return null
  if (children.length === 1) return children[0]!
  return split(tree.dir, children, scale(sizes))
}

function mapPanels(tree: LayoutNode, fn: (id: string) => LayoutNode | null): LayoutNode | null {
  if (tree.kind === 'panel') return fn(tree.id)
  return split(tree.dir, tree.children.map((c) => mapPanels(c, fn) ?? { kind: 'panel', id: '\u0000' }), [...tree.sizes])
}
function prune(tree: LayoutNode | null): LayoutNode | null {
  if (!tree) return null
  if (tree.kind === 'panel') return tree.id === '\u0000' ? null : tree
  const keep = tree.children.map((c, i) => [prune(c), tree.sizes[i]!] as const).filter(([c]) => c)
  return normalize(split(tree.dir, keep.map(([c]) => c!), keep.map(([, s]) => s)))
}

export function removePanel(tree: LayoutNode | null, id: string): LayoutNode | null {
  if (!tree) return null
  return prune(mapPanels(tree, (p) => (p === id ? null : panel(p))))
}
export function replacePanel(tree: LayoutNode | null, oldId: string, newId: string): LayoutNode | null {
  return tree && mapPanels(tree, (p) => panel(p === oldId ? newId : p))
}
export function swapPanels(tree: LayoutNode | null, a: string, b: string): LayoutNode | null {
  return tree && mapPanels(tree, (p) => panel(p === a ? b : p === b ? a : p))
}

/** Прямоугольники панелей и разделителей в долях комнаты */
export function panelRects(tree: LayoutNode | null) {
  const panels: Record<string, Rect> = {}
  const separators: Separator[] = []
  function walk(node: LayoutNode, r: Rect, path: number[]) {
    if (node.kind === 'panel') { panels[node.id] = r; return }
    let offset = 0
    node.children.forEach((c, i) => {
      const s = node.sizes[i]!
      const child = node.dir === 'row' ? { x: r.x + offset * r.w, y: r.y, w: s * r.w, h: r.h } : { x: r.x, y: r.y + offset * r.h, w: r.w, h: s * r.h }
      if (i > 0) separators.push({ path, index: i, dir: node.dir, extent: r, rect: node.dir === 'row' ? { x: child.x, y: r.y, w: 0, h: r.h } : { x: r.x, y: child.y, w: r.w, h: 0 } })
      walk(c, child, [...path, i])
      offset += s
    })
  }
  if (tree) walk(tree, { x: 0, y: 0, w: 1, h: 1 }, [])
  return { panels, separators }
}

/**
 * Новая панель делит пополам самую большую по площади панель вдоль её длинной стороны.
 * aspect — ширина комнаты, делённая на высоту: от него зависит, какая сторона длиннее.
 */
export function addPanel(tree: LayoutNode | null, id: string, aspect = 16 / 9): LayoutNode {
  if (!tree) return panel(id)
  const rects = panelRects(tree).panels
  const [target] = Object.entries(rects).sort((a, b) => b[1].w * b[1].h - a[1].w * a[1].h)[0]!
  const r = rects[target]!
  const dir = r.w * aspect >= r.h ? 'row' : 'column'
  return normalize(mapPanels(tree, (p) => (p === target ? split(dir, [panel(p), panel(id)], [0.5, 0.5]) : panel(p))))!
}

const SIDE: Record<Exclude<Zone, 'center'>, { dir: 'row' | 'column'; first: boolean }> = {
  left: { dir: 'row', first: true }, right: { dir: 'row', first: false },
  top: { dir: 'column', first: true }, bottom: { dir: 'column', first: false },
}

/**
 * Перенос панели: target — другая панель или 'root' (край всей комнаты).
 * center — поменять местами; сторона — встать рядом с целью, разделив её место пополам;
 * край комнаты — на всю высоту или ширину, треть места.
 */
export function dropPanel(tree: LayoutNode | null, source: string, target: string, zone: Zone): LayoutNode | null {
  if (!tree || source === target || !panelIds(tree).includes(source)) return tree
  if (target !== 'root' && !panelIds(tree).includes(target)) return tree
  if (zone === 'center') return target === 'root' ? tree : swapPanels(tree, source, target)
  const { dir, first } = SIDE[zone]
  const rest = removePanel(tree, source)
  if (!rest) return panel(source)
  if (target === 'root') {
    return normalize(split(dir, first ? [panel(source), rest] : [rest, panel(source)], first ? [1 / 3, 2 / 3] : [2 / 3, 1 / 3]))
  }
  return normalize(mapPanels(rest, (p) => (p === target ? split(dir, first ? [panel(source), panel(p)] : [panel(p), panel(source)], [0.5, 0.5]) : panel(p))))
}

export type Corner = 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'

/** Размер сетки для n панелей: на широком экране 4 → 2×2, 5–6 → 3×2; на узком — по две в ряд */
export function gridShape(n: number, aspect = 16 / 9) {
  const cols = n <= 3 ? n : aspect >= 1.2 ? Math.ceil(n / 2) : 2
  return { cols, rows: Math.ceil(n / cols) }
}

/** Ровная сетка в порядке ids: ряды сверху вниз, неполный последний ряд растянут на всю ширину */
export function gridLayout(ids: string[], aspect = 16 / 9): LayoutNode | null {
  if (!ids.length) return null
  const { cols, rows } = gridShape(ids.length, aspect)
  const lines: LayoutNode[] = []
  for (let r = 0; r < rows; r++) {
    const line = ids.slice(r * cols, r * cols + cols)
    lines.push(line.length === 1 ? panel(line[0]!) : split('row', line.map(panel), Array(line.length).fill(1 / line.length)))
  }
  return normalize(lines.length === 1 ? lines[0]! : split('column', lines, Array(lines.length).fill(1 / lines.length)))
}

/**
 * Перенос в угол комнаты: панели выстраиваются ровной сеткой, а переносимая встаёт в выбранный угол,
 * как четверть экрана в Windows. Имеет смысл, когда панелей хотя бы четыре: иначе сетки нет.
 */
export function cornerDrop(tree: LayoutNode | null, source: string, corner: Corner, aspect = 16 / 9): LayoutNode | null {
  const ids = panelIds(tree)
  if (!ids.includes(source) || ids.length < 4) return tree
  const rest = ids.filter((id) => id !== source)
  const { cols, rows } = gridShape(ids.length, aspect)
  const at = { 'top-left': 0, 'top-right': cols - 1, 'bottom-left': (rows - 1) * cols, 'bottom-right': ids.length - 1 }[corner]
  rest.splice(at, 0, source)
  return gridLayout(rest, aspect)
}

/** Сдвиг разделителя index в группе по пути path; ни одна часть не становится меньше minFraction этой группы */
export function resizeSplit(tree: LayoutNode | null, path: number[], index: number, delta: number, minFraction = 0.1): LayoutNode | null {
  if (!tree) return tree
  function walk(node: LayoutNode, depth: number): LayoutNode {
    if (node.kind === 'panel') return node
    if (depth < path.length) return split(node.dir, node.children.map((c, i) => (i === path[depth] ? walk(c, depth + 1) : c)), [...node.sizes])
    const sizes = [...node.sizes]
    const a = sizes[index - 1]!, b = sizes[index]!
    const d = Math.max(minFraction - a, Math.min(b - minFraction, delta))
    if (a + d < minFraction || b - d < minFraction) return node
    sizes[index - 1] = a + d
    sizes[index] = b - d
    return split(node.dir, node.children, sizes)
  }
  return walk(tree, 0)
}

/** Проверка дерева, прочитанного из браузера: правильная форма и только известные панели */
export function sanitize(value: unknown, known: (id: string) => boolean, limit = 6): LayoutNode | null {
  // Повторы и всё сверх лимита отбрасываются по ходу обхода: остаются первые вхождения
  const seen = new Set<string>()
  function check(node: unknown): LayoutNode | null {
    if (!node || typeof node !== 'object') return null
    const n = node as Record<string, unknown>
    if (n.kind === 'panel') {
      if (typeof n.id !== 'string' || !known(n.id) || seen.has(n.id) || seen.size >= limit) return null
      seen.add(n.id)
      return panel(n.id)
    }
    if (n.kind !== 'split' || (n.dir !== 'row' && n.dir !== 'column') || !Array.isArray(n.children)) return null
    const sizes = Array.isArray(n.sizes) ? (n.sizes as unknown[]).map((v) => (typeof v === 'number' && v > 0 ? v : 0)) : []
    const children = n.children as unknown[]
    const kept = children.map((c, i) => [check(c), sizes[i] || 1 / children.length] as const).filter(([c]) => c)
    return normalize(split(n.dir, kept.map(([c]) => c!), kept.map(([, s]) => s)))
  }
  return check(value)
}
