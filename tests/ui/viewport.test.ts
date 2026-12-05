import { describe, expect, it } from 'vitest'
import { visiblePosition, positionKey, jumpScrollDelta, type BlockRect } from '../../shared/viewport'
import { blockNumbers } from '../../shared/sections'

const screen = { top: 100, bottom: 600, left: 0, right: 400 }
function block(id: string, top: number, bottom: number, left = 0): BlockRect {
  return { rect: { top, bottom, left, right: left + 400 }, position: { blockId: id, rev: 1, scope: 'main', progress: 0 } }
}
describe('видимая область', () => {
  it('prefers the last interaction while even part of its block is visible', () => {
    const edge = block('edge', 20, 102)
    const center = block('center', 110, 550)
    const focus = { target: edge.position, at: 123 }
    expect(visiblePosition([edge, center], screen, focus).primary?.blockId).toBe('edge')
    const clipped = { ...screen, top: 103 }
    expect(visiblePosition([edge, center], clipped, focus)).toMatchObject({ primary: { blockId: 'center' }, focus })
  })

  it('передаёт несколько блоков и выбирает блок под центром', () => {
    const result = visiblePosition([block('a', 50, 220), block('b', 230, 470), block('c', 480, 700)], screen)
    expect(result.blocks.map((p) => p.blockId)).toEqual(['b', 'a', 'c'])
    expect(result.primary?.blockId).toBe('b')
  })
  it('учитывает огромный блок, начало которого выше экрана', () => {
    const result = visiblePosition([block('long', -4000, 6000)], screen)
    expect(result.primary?.blockId).toBe('long')
    expect(result.primary?.progress).toBeCloseTo(.435)
  })
  it('отбрасывает края ниже порога и учитывает половину короткого блока', () => {
    const result = visiblePosition([block('edge', 570, 800), block('short', 90, 110), block('too-small', 80, 105)], screen)
    expect(result.blocks.map((p) => p.blockId)).toEqual(['short'])
  })
  it('выбирает наибольшую видимую площадь, если центр в промежутке', () => {
    expect(visiblePosition([block('a', 120, 300), block('b', 400, 600)], screen).primary?.blockId).toBe('b')
  })
  it('не считает блоки вне горизонтальной области и в скрытом контейнере', () => {
    expect(visiblePosition([block('other', 200, 400, 500)], screen).blocks).toEqual([])
    expect(visiblePosition([block('hidden', 0, 500)], { top: 0, bottom: 0, left: 0, right: 0 }).blocks).toEqual([])
  })
  it('различает блоки, основное задание и задания ДЗ', () => {
    const base = { blockId: 'a', scope: 'main' as const, progress: 0 }
    expect(positionKey(base)).not.toBe(positionKey({ ...base, blockId: 'b' }))
    expect(positionKey(base)).not.toBe(positionKey({ ...base, scope: 'homework', hwId: 'h' }))
  })
})

describe('порядковые обозначения со стабильной идентичностью', () => {
  const blocks = [{ id: 'a', type: 'gaps' }, { id: 'b', type: 'theory' }, { id: 'c', type: 'essay' }, { id: 'd', type: 'link' }]
  it('пересчитывает номера после перестановки, сохраняя ID', () => {
    const before = blockNumbers(blocks)
    const reordered = [blocks[2]!, blocks[0]!, blocks[1]!, blocks[3]!]
    const after = blockNumbers(reordered)
    expect(before.get('a')).toBe('У.1')
    expect(after.get('a')).toBe('У.2')
    expect(after.get('c')).toBe('У.1')
    expect(reordered.map((b) => b.id).sort()).toEqual(blocks.map((b) => b.id).sort())
  })
  it('прежняя версия и личный блок не сдвигают номера и получают постоянный постфикс', () => {
    const result=blockNumbers([{id:'a',type:'gaps',title:''},{id:'old',type:'gaps',title:'',own:{kind:'old',n:1,of:'a'}},{id:'mine',type:'theory',title:'',own:{kind:'personal',n:4}},{id:'b',type:'gaps',title:''}])
    expect([...result.entries()]).toEqual([['a','У.1'],['b','У.2'],['old','У.С1'],['mine','Т.Л4']])
  })
  it('корректно отображает сотни заданий и закрывает пробелы после удаления', () => {
    const many = Array.from({ length: 1001 }, (_, i) => ({ id: String(i), type: 'gaps' }))
    expect(blockNumbers(many).get('1000')).toBe('У.1001')
    expect(blockNumbers(many.slice(1)).get('1000')).toBe('У.1000')
  })
})

describe('переход в собственном контейнере',()=>{
  const area={top:120,bottom:720,left:0,right:400}
  it('центрирует текстовый ориентир с учётом шапки',()=>{
    expect(jumpScrollDelta({top:-2000,bottom:2000,left:0,right:400},area,.5,{top:600,bottom:640,left:0,right:400})).toBe(200)
  })
  it('находит место внутри длинного блока и при увеличенном масштабе',()=>{
    expect(jumpScrollDelta({top:-2000,bottom:2000,left:0,right:400},area,.75)).toBe(580)
    expect(jumpScrollDelta({top:-2800,bottom:2800,left:0,right:400},area,.75)).toBe(980)
  })
})
