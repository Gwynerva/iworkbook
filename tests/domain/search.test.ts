import { describe, expect, it } from 'vitest'
import { parseExercise } from '../../shared/exercise'
import { fromBlock, fromViewBlock, searchBlocks, type SearchDoc } from '../../shared/search'
import { htmlText } from '../../shared/text'
import type { Block, ViewBlock } from '../../shared/types'

const view = (b: Partial<ViewBlock> & Pick<ViewBlock, 'id' | 'type'>): ViewBlock => ({ rev: 1, title: '', feedback: 'off', ...b })

const gaps = parseExercise('gaps', { text: 'Предл(а)жить, изл(о)гать' })
const docs: SearchDoc[] = [
  fromViewBlock(view({ id: 's1', type: 'section', title: 'Орфография', code: '2' })),
  fromViewBlock(view({ id: 't1', type: 'theory', title: 'Ударение в глаголах', code: 'Т.2.1', html: '<p>Запоминайте&nbsp;<b>ударение</b> вместе со словом: звалА, клЕить.</p><p>Ещё правило.</p>' })),
  fromViewBlock(view({ id: 'e1', type: 'gaps', title: 'ЛАГ–ЛОЖ', code: 'У.2.1', doc: gaps.doc, key: gaps.key, instruction: 'Вставьте пропущенные гласные.' })),
  fromViewBlock(view({ id: 'e2', type: 'punctuation', title: '', code: 'У.2.2', doc: parseExercise('punctuation', { text: 'Ветер стих[,] и стало тихо.' }).doc })),
  fromViewBlock(view({ id: 'e3', type: 'gaps', title: 'Другое', code: 'У.3.1', doc: parseExercise('gaps', { text: 'Пр(и)йти' }).doc })),
]
const ids = (q: string) => searchBlocks(docs, q).map((r) => r.id)

describe('поиск в оглавлении', () => {
  it('находит по номеру: точно, в нижнем регистре и в английской раскладке', () => {
    expect(ids('У.2.1')[0]).toBe('e1')
    expect(ids('у.2.1')[0]).toBe('e1')
    expect(ids('y.2.1')[0]).toBe('e1')
  })
  it('номер-префикс находит все блоки раздела, но не соседний раздел', () => {
    expect(ids('у.2')).toEqual(expect.arrayContaining(['e1', 'e2']))
    expect(ids('у.2')).not.toContain('e3')
  })
  it('номер можно набрать без точек и без буквы', () => {
    const many: SearchDoc[] = [
      { id: 'a', code: 'У.2.3.5', type: 'gaps', typeLabel: 'Вставить букву', title: 'А', text: '' },
      { id: 'b', code: 'Т.2.3.5', type: 'theory', typeLabel: 'Теория', title: 'Б', text: '' },
      { id: 'c', code: 'У.2.3.6', type: 'gaps', typeLabel: 'Вставить букву', title: 'В', text: '' },
      { id: 'd', code: 'У.23.5', type: 'gaps', typeLabel: 'Вставить букву', title: 'Г', text: '' },
      { id: 'e', code: 'У.12.1', type: 'gaps', typeLabel: 'Вставить букву', title: 'Д', text: 'страница 235' },
    ]
    const found = (q: string) => searchBlocks(many, q).map((r) => `${r.id}:${r.where}`)
    // слитные цифры подходят и к 2.3.5, и к 23.5 — показываем оба номера, потом текст с «235»
    expect(found('235')).toEqual(['a:code', 'b:code', 'd:code', 'e:text'])
    expect(found('у235')).toEqual(['a:code', 'd:code'])
    expect(found('y.235')).toEqual(['a:code', 'd:code'])
    // с точками — только точный номер
    expect(found('2.3.5')).toEqual(['a:code', 'b:code'])
    expect(found('у.23.5')).toEqual(['d:code'])
    // «23» — всё внутри 2.3 и 23, затем текст, где встречается «23»
    expect(found('23')).toEqual(['a:code', 'b:code', 'c:code', 'd:code', 'e:text'])
    expect(found('121')).toEqual(['e:code'])
    expect(found('у.12.1')).toEqual(['e:code'])
    // одна цифра — раздел, а не слитная запись: «5» не находит 2.3.5
    expect(found('5')).not.toContain('a:code')
  })
  it('находит сами разделы по названию и номеру', () => {
    expect(ids('орфограф')).toEqual(['s1'])
    expect(searchBlocks(docs, '2')[0]?.id).toBe('s1')
  })
  it('находит по типу упражнения', () => {
    expect(ids('препинан')).toEqual(['e2'])
  })
  it('находит по словам из текста упражнения и из HTML теории', () => {
    expect(ids('изл')).toContain('e1')
    expect(ids('звала')).toEqual(['t1'])
    expect(ids('запоминайте ударение')).toEqual(['t1'])
  })
  it('ё и е не различаются', () => {
    expect(ids('еще правило')).toEqual(['t1'])
    expect(ids('ещё')).toEqual(['t1'])
  })
  it('все слова запроса должны найтись', () => {
    expect(ids('ударение ветер')).toEqual([])
  })
  it('правильные ответы не находятся', () => {
    expect(ids('предложить')).toEqual([])
    expect(ids('придти')).toEqual([])
  })
  it('название важнее содержимого', () => {
    expect(searchBlocks(docs, 'ударение')[0]?.where).toBe('title')
  })
  it('фрагмент вокруг совпадения размечен', () => {
    const [r] = searchBlocks(docs, 'клеить')
    expect(r?.where).toBe('text')
    expect(r?.snippet?.some((p) => p.hit && p.text.toLowerCase() === 'клеить')).toBe(true)
  })
  it('пустой запрос ничего не возвращает', () => {
    expect(searchBlocks(docs, '   ')).toEqual([])
  })
})

describe('индекс блоков', () => {
  it('теория без тегов и сущностей', () => {
    expect(htmlText('&constructor; &__proto__;')).toBe('&constructor; &__proto__;')
    expect(htmlText('<h2>Тема</h2><p>a&nbsp;&laquo;b&raquo;&#x2014;c</p>')).toBe('Тема a «b»—c')
  })
  it('блок редактора разбирается так же, как у ученика, и без ответов', () => {
    const b: Block = { id: 'x', type: 'gaps', title: 'Т', content: { text: 'Предл(а)жить' } }
    const d = fromBlock(b, 'У.1.1')
    expect(d.code).toBe('У.1.1')
    expect(d.text).not.toMatch(/предложить/i)
    expect(d.text).toMatch(/предл/i)
  })
})
