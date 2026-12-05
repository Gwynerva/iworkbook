import { describe, expect, it } from 'vitest'
import { blockNumbers, groupSections, tocMode, TOC_GAP, TOC_WIDTH } from '../../shared/sections'
import { isExercise, parseExercise, evaluate } from '../../shared/exercise'

describe('вложенные разделы и номера', () => {
  const blocks = [
    { id: 'a', type: 'section', title: 'Раздел', level: 1 },
    { id: 'b', type: 'section', title: 'Подраздел', level: 2 },
    { id: 'c', type: 'gaps', title: '' },
    { id: 'd', type: 'section', title: 'Пункт', level: 3 },
    { id: 'e', type: 'theory', title: '' },
    { id: 'f', type: 'punctuation', title: '' },
    { id: 'g', type: 'section', title: 'Следующий', level: 1 },
    { id: 'h', type: 'essay', title: '' },
  ]
  it('считает потомков в каждом родительском разделе', () => {
    const { sections, sectionOf } = groupSections(blocks)
    expect(sections[0]?.blockIds).toEqual(['c', 'e', 'f'])
    expect(sections[1]?.blockIds).toEqual(['c', 'e', 'f'])
    expect(sections[2]?.parentId).toBe('b')
    expect(sectionOf.get('f')).toBe('d')
  })
  it('нумерует упражнения и теорию внутри вложенных разделов', () => {
    const numbers = blockNumbers(blocks)
    expect([numbers.get('c'), numbers.get('e'), numbers.get('f'), numbers.get('h')]).toEqual(['У.1.1.1', 'Т.1.1.1.1', 'У.1.1.1.1', 'У.2.1'])
  })
})

describe('знаки препинания', () => {
  it('проверяет разные знаки и убирает отключённые промежутки', () => {
    const p = parseExercise('punctuation', { text: 'Солнце село, стало темно: ночь — рядом.', marks: [',', '—', ':'], numbered: true, disabledSlots: ['s0'] })
    expect(p.doc.numbered).toBe(true)
    expect(p.doc.keys).not.toContain('s0')
    expect(Object.values(p.key)).toEqual([',', ':', '—'])
    const first = Object.keys(p.key)[0]!
    expect(evaluate('punctuation', p.doc, p.key, { [first]: ',' }, false)[first]).toBe('ok')
  })
})

describe('оглавление: сбоку или кнопкой', () => {
  const threshold = TOC_WIDTH + TOC_GAP + 640
  it('встаёт сбоку ровно с той ширины, где содержимому хватает места', () => {
    expect(tocMode(threshold, 640)).toBe('side')
    expect(tocMode(threshold - 1, 640)).toBe('fab')
    expect(tocMode(1600, 640)).toBe('side')
  })
  it('на телефоне и в узкой панели занятия — кнопка', () => {
    expect(tocMode(375, 640)).toBe('fab')
    expect(tocMode(620, 560)).toBe('fab')
  })
  it('порог зависит от того, сколько места нужно содержимому', () => {
    expect(tocMode(900, 560)).toBe('side')
    expect(tocMode(900, 720)).toBe('fab')
  })
})
