// Маркер: один движок выделения для теории и всех упражнений.
// Размечаемые места в вёрстке помечены атрибутом data-m="<позиция начала>":
//   текст — элемент, весь текст которого размечается посимвольно;
//   поле ответа — элемент с data-atom, занимает одну позицию целиком.
// Провести указателем — выделить ровно пройденные символы (с пробелами и знаками);
// нажать без движения — выделить слово под указателем. Что такое позиции — см. shared/annotations.ts.
import { isHighlighted } from '#shared/annotations'
import type { HighlightRange } from '#shared/types'
import type { Ref } from 'vue'

interface Hit {
  /** Позиция границы между символами */
  pos: number
  /** То же место в вёрстке — для предпросмотра выделения */
  node: Node
  offset: number
  leaf: HTMLElement
}

const PREVIEW = 'marker-drag'
type CaretDocument = Document & {
  caretPositionFromPoint?(x: number, y: number): { offsetNode: Node; offset: number } | null
  caretRangeFromPoint?(x: number, y: number): Range | null
}

function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  const d = document as CaretDocument
  if (d.caretPositionFromPoint) {
    const p = d.caretPositionFromPoint(x, y)
    return p ? { node: p.offsetNode, offset: p.offset } : null
  }
  const r = d.caretRangeFromPoint?.(x, y)
  return r ? { node: r.startContainer, offset: r.startOffset } : null
}

const isAtom = (leaf: HTMLElement) => leaf.dataset.atom !== undefined
const leafStart = (leaf: HTMLElement) => Number(leaf.dataset.m)
const leafLength = (leaf: HTMLElement) => (isAtom(leaf) ? 1 : (leaf.textContent?.length ?? 0))

export function useMarker(
  root: Ref<HTMLElement | undefined>,
  tool: () => string | null | undefined,
  ranges: () => readonly HighlightRange[] | undefined,
  emit: (from: number, to: number, color: string | null) => void,
) {
  let anchor: Hit | null = null
  let current: Hit | null = null

  /** Ближняя к указателю граница элемента целиком */
  function edge(leaf: HTMLElement, x: number): Hit {
    const r = leaf.getBoundingClientRect()
    const after = x > r.left + r.width / 2
    const parent = leaf.parentNode!
    const index = Array.prototype.indexOf.call(parent.childNodes, leaf) as number
    return { pos: leafStart(leaf) + (after ? leafLength(leaf) : 0), node: parent, offset: index + (after ? 1 : 0), leaf }
  }

  function hit(x: number, y: number): Hit | null {
    const el = root.value
    if (!el) return null
    const c = caretAt(x, y)
    if (c && el.contains(c.node)) {
      const leaf = (c.node instanceof Element ? c.node : c.node.parentElement)?.closest<HTMLElement>('[data-m]')
      if (leaf && el.contains(leaf)) {
        if (isAtom(leaf) || !(c.node instanceof Text)) return edge(leaf, x)
        let before = 0
        const walker = document.createTreeWalker(leaf, NodeFilter.SHOW_TEXT)
        while (walker.nextNode() && walker.currentNode !== c.node) before += (walker.currentNode as Text).data.length
        return { pos: leafStart(leaf) + before + c.offset, node: c.node, offset: c.offset, leaf }
      }
    }
    const leaf = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-m]')
    return leaf && el.contains(leaf) ? edge(leaf, x) : null
  }

  /** Слово (или пробел, или поле ответа) под указателем */
  function unit(h: Hit): [number, number] {
    const start = leafStart(h.leaf)
    if (isAtom(h.leaf)) return [start, start + 1]
    const text = h.leaf.textContent ?? ''
    if (!text) return [start, start]
    const space = (i: number) => /\s/.test(text[i]!)
    let i = Math.min(Math.max(h.pos - start, 0), text.length - 1)
    // Граница между словом и пробелом: нажимали на слово
    if (space(i) && i > 0 && !space(i - 1)) i--
    const kind = space(i)
    let a = i
    let b = i + 1
    while (a > 0 && space(a - 1) === kind) a--
    while (b < text.length && space(b) === kind) b++
    return [start + a, start + b]
  }

  const highlights = () => (typeof CSS !== 'undefined' && 'highlights' in CSS ? CSS.highlights : undefined)
  function preview() {
    const registry = highlights()
    if (!registry || !anchor || !current) return
    const [a, b] = anchor.pos <= current.pos ? [anchor, current] : [current, anchor]
    try {
      const range = new Range()
      range.setStart(a.node, a.offset)
      range.setEnd(b.node, b.offset)
      registry.set(PREVIEW, new Highlight(range))
    } catch { registry.delete(PREVIEW) }
  }
  function clear() {
    anchor = current = null
    highlights()?.delete(PREVIEW)
  }

  function down(e: PointerEvent) {
    if (!tool()) return
    const h = hit(e.clientX, e.clientY)
    if (!h) return
    e.preventDefault()
    anchor = current = h
    root.value?.setPointerCapture(e.pointerId)
  }
  function move(e: PointerEvent) {
    if (!anchor) return
    const h = hit(e.clientX, e.clientY)
    if (!h) return
    current = h
    preview()
  }
  function up() {
    const t = tool()
    if (!anchor || !current || !t) return clear()
    const [from, to] = anchor.pos === current.pos ? unit(anchor) : [Math.min(anchor.pos, current.pos), Math.max(anchor.pos, current.pos)]
    clear()
    if (to <= from) return
    // Повторное выделение тем же цветом снимает пометку
    emit(from, to, t === 'erase' || isHighlighted(ranges() ?? [], from, to, t) ? null : t)
  }
  /** Пока включён маркер, щелчки не должны доходить до полей и ссылок */
  function click(e: MouseEvent) {
    if (tool()) {
      e.preventDefault()
      e.stopPropagation()
    }
  }
  onBeforeUnmount(clear)

  return { down, move, up, cancel: clear, click }
}

/** Закрасить текст элемента-листа (data-m) по отрезкам пометок, не трогая сам элемент */
export function paintLeaf(leaf: HTMLElement, pieces: { from: number; to: number; color?: string }[]) {
  const text = leaf.textContent ?? ''
  const start = leafStart(leaf)
  leaf.replaceChildren(...pieces.map((p) => {
    const part = text.slice(p.from - start, p.to - start)
    if (!p.color) return document.createTextNode(part)
    const span = document.createElement('span')
    span.className = `hl hl-${p.color}`
    span.textContent = part
    return span
  }))
}
