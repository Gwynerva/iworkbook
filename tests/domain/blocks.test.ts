import { describe, expect, it } from 'vitest'
import { BlockError, canonical, normalizeBlock, normalizeBlocks, sameContent } from '../../shared/blocks/canonical'
import { anchorsFrom, materialize, nextOwnNumber, normalizeCopyBlocks } from '../../shared/blocks/copy'
import { BLOCK_TYPES, blockDefinition, createBlock } from '../../shared/blocks/registry'
import type { Block, CopyBlock, OwnBlock } from '../../shared/blocks/types'
import { moveBlock } from '../../shared/blockMoves'
import { blockNumbers, groupSections } from '../../shared/sections'

const section = (id: string, level = 1): Block => ({ id, type: 'section', title: id, content: { level } })
const gaps = (id: string, text = 'М/а/ма'): Block => ({ id, type: 'gaps', title: id, content: { text } })
const theory = (id: string): Block => ({ id, type: 'theory', title: id, content: { html: '<p>Правило</p>' } })
const personal = (block: Block, n: number): CopyBlock => ({ ...block, own: { kind: 'personal', n } })
const old = (block: Block, n: number, of: string): CopyBlock => ({ ...block, own: { kind: 'old', n, of } })

describe('канонический вид', () => {
  it('не зависит от порядка ключей и от пустых необязательных полей', () => {
    const a = normalizeBlock({ id: 'a', type: 'punctuation', title: 'Т', content: { text: 'Да, нет', numbered: false, disabledSlots: [], sample: '  ', чужое: 1 } })
    const b = normalizeBlock({ content: { text: 'Да, нет' }, title: 'Т', type: 'punctuation', id: 'a' })
    expect(canonical(a)).toBe(canonical(b))
    expect(a.content).toEqual({ text: 'Да, нет' })
  })
  it.each(BLOCK_TYPES)('%s: нормализация идемпотентна, новый блок уже каноничен', (type) => {
    const def = blockDefinition(type)
    const fresh = createBlock(type, 'x')
    expect(canonical(normalizeBlock(fresh))).toBe(canonical(fresh))
    const messy = def.normalize({ text: 'Мама мыла раму, а папа — нет\r\nвторая: строка', html: '<p>а</p>', url: ' https://example.com ', level: 7, roles: { w0: 'subj', w1: 'bold', w99: 'subj', w2: 'нет' }, tools: ['italic', 'bold', 'x'], minWords: '12.7', reverse: true, numbered: true, disabledSlots: ['s3', 's0', 's0', 's99'], лишнее: true } as never)
    expect(def.normalize(messy as never)).toEqual(messy)
    expect(JSON.stringify(messy)).not.toContain('лишнее')
  })
  it('убирает отметки и отключённые места, которых больше нет в тексте', () => {
    expect(normalizeBlock({ id: 'm', type: 'members', title: '', content: { text: 'Мама мыла', roles: { w0: 'subj', w5: 'pred', w1: 'bold' } } }).content).toEqual({ text: 'Мама мыла', roles: { w0: 'subj' } })
    expect(normalizeBlock({ id: 'k', type: 'marks', title: '', content: { text: 'Мама мыла', roles: { w0: 'bold', w1: 'red' }, tools: ['bold'] } }).content).toEqual({ text: 'Мама мыла', roles: { w0: 'bold' }, tools: ['bold'] })
    expect(normalizeBlock({ id: 'p', type: 'punctuation', title: '', content: { text: 'Да, нет', disabledSlots: ['s1', 's0', 's7'] } }).content).toEqual({ text: 'Да, нет', disabledSlots: ['s0', 's1'] })
  })
  it('цепочка правок, вернувшая тетрадь к прежнему состоянию, правкой не считается', () => {
    const start = normalizeBlocks([section('s'), gaps('a'), gaps('b'), section('s2'), gaps('c')])
    let blocks: Block[] = [...start, gaps('new')]
    blocks = moveBlock(blocks, 'a', { id: 'c', placement: 'after' })!
    blocks = blocks.map((b) => (b.id === 'b' ? { ...b, title: 'другое', content: { text: 'Н/о/вое', sample: 'образец' } } : b))
    expect(canonical(normalizeBlocks(blocks))).not.toBe(canonical(start))
    blocks = blocks.filter((b) => b.id !== 'new')
    blocks = moveBlock(blocks, 'a', { id: 'b', placement: 'before' })!
    blocks = blocks.map((b) => (b.id === 'b' ? { ...b, title: 'b', content: { sample: '', text: 'М/а/ма' } } : b))
    expect(canonical(normalizeBlocks(blocks))).toBe(canonical(start))
  })
  it('выравнивает вложенность разделов', () => {
    const blocks = normalizeBlocks([{ id: 's', type: 'section', title: 'Р', content: { level: 3 } }, { id: 't', type: 'section', title: 'П', content: { level: 3 } }])
    expect(blocks.map((b) => b.content)).toEqual([{ level: 1 }, { level: 2 }])
  })
  it('отвергает неизвестные типы, повторные и негодные id', () => {
    expect(() => normalizeBlocks([{ id: 'a', type: 'video', title: '', content: {} }])).toThrow(BlockError)
    expect(() => normalizeBlocks([gaps('a'), gaps('a')])).toThrow(BlockError)
    expect(() => normalizeBlocks([gaps('a b')])).toThrow(BlockError)
    expect(() => normalizeBlocks({})).toThrow(BlockError)
  })
  it('сравнивает содержимое без учёта заголовка', () => {
    expect(sameContent(gaps('a'), { ...gaps('b'), title: 'иначе' })).toBe(true)
    expect(sameContent(gaps('a'), gaps('a', 'М/о/ма'))).toBe(false)
    expect(sameContent(gaps('a'), { ...gaps('a'), type: 'brackets' })).toBe(false)
  })
  it('находит и переименовывает файлы в содержимом', () => {
    const t = blockDefinition('theory'), l = blockDefinition('link')
    const content = { html: '<p><img src="/files/abc-1"><a href="/files/def_2">x</a><img src="/files/abc-1"></p>' }
    expect(t.fileIds(content)).toEqual(['abc-1', 'def_2'])
    expect(t.mapFiles(content, (id) => `new-${id}`).html).toBe('<p><img src="/files/new-abc-1"><a href="/files/new-def_2">x</a><img src="/files/new-abc-1"></p>')
    expect(l.fileIds({ url: '', fileId: 'f', label: '' })).toEqual(['f'])
    expect(l.mapFiles({ url: '', fileId: 'f', label: '' }, () => 'g').fileId).toBe('g')
  })
})

describe('состав копии ученика', () => {
  const master = [section('s1'), gaps('a'), gaps('b'), section('s2'), gaps('c')]
  const list: CopyBlock[] = [personal(theory('p0'), 1), master[0]!, master[1]!, personal(gaps('p1'), 2), old(gaps('o1', 'Ст/а/рое'), 1, 'a'), master[2]!, personal(section('ps', 2), 3), personal(gaps('p2'), 4), master[3]!, master[4]!, personal(gaps('p3'), 5)]

  it('якоря и сборка взаимно обратны', () => {
    const own = anchorsFrom(list)
    expect(own.map((b) => [b.id, b.after, b.in])).toEqual([['p0', null, null], ['p1', 'a', 's1'], ['o1', 'p1', 's1'], ['ps', 'b', 's1'], ['p2', 'ps', 'ps'], ['p3', 'c', 's2']])
    expect(materialize(master, own)).toEqual(list)
    expect(canonical(anchorsFrom(materialize(master, own)))).toBe(canonical(own))
  })
  it('собственные блоки не меняют структуру и номера мастер-тетради', () => {
    const plain = blockNumbers(master), mixed = blockNumbers(list)
    for (const b of master) expect(mixed.get(b.id)).toBe(plain.get(b.id))
    expect(Object.fromEntries([...mixed].filter(([id]) => !plain.has(id)))).toEqual({ p0: 'Т.Л1', p1: 'У.1.Л2', o1: 'У.1.С1', ps: '1.Л3', p2: 'У.1.Л3.Л4', p3: 'У.2.Л5' })
    const { sectionOf, sections } = groupSections(list)
    expect(sectionOf.get('b')).toBe('s1')
    expect(sectionOf.get('p2')).toBe('ps')
    expect(sectionOf.get('c')).toBe('s2')
    expect(sections.find((s) => s.id === 'ps')).toMatchObject({ parentId: 's1', blockIds: ['p2'] })
    expect(sections.find((s) => s.id === 's1')?.blockIds).toEqual(['a', 'p1', 'o1', 'b', 'p2'])
  })
  it('при изменении мастера собственные блоки остаются у своих якорей', () => {
    const own = anchorsFrom(list)
    const next = [section('s1'), gaps('a'), gaps('added'), gaps('b'), section('s2'), gaps('c')]
    expect(materialize(next, own).map((b) => b.id)).toEqual(['p0', 's1', 'a', 'p1', 'o1', 'added', 'b', 'ps', 'p2', 's2', 'c', 'p3'])
  })
  it('если якорь исчез, блок встаёт в конец своего раздела, а без раздела — в конец тетради', () => {
    const own = anchorsFrom(list)
    expect(materialize([section('s1'), gaps('b'), section('s2'), gaps('c')], own).map((b) => b.id)).toEqual(['p0', 's1', 'b', 'ps', 'p2', 'p1', 'o1', 's2', 'c', 'p3'])
    expect(materialize([gaps('z')], own).map((b) => b.id)).toEqual(['p0', 'z', 'p1', 'o1', 'ps', 'p2', 'p3'])
  })
  it('номер следующего собственного блока — следующий в своей серии', () => {
    expect(nextOwnNumber(list, 'personal')).toBe(6)
    expect(nextOwnNumber(list, 'old')).toBe(2)
    expect(nextOwnNumber(master, 'personal')).toBe(1)
  })
  it('нормализация копии не даёт менять, удалять и переставлять мастер-блоки', () => {
    const edited = list.map((b) => (b.id === 'a' ? { ...b, title: 'взлом', content: { text: 'другое' } } : b))
    expect(normalizeCopyBlocks(edited, master).find((b) => b.id === 'a')).toBe(master[1])
    expect(() => normalizeCopyBlocks(list.filter((b) => b.id !== 'a'), master)).toThrow(BlockError)
    expect(() => normalizeCopyBlocks([...list].reverse(), master)).toThrow(BlockError)
    expect(() => normalizeCopyBlocks([...list, personal(gaps('dup'), 5)], master)).toThrow(BlockError)
    expect(() => normalizeCopyBlocks([...list, gaps('чужой')], master)).toThrow(BlockError)
    const own: OwnBlock[] = anchorsFrom(normalizeCopyBlocks(list, master))
    expect(canonical(own)).toBe(canonical(anchorsFrom(list)))
  })
})
