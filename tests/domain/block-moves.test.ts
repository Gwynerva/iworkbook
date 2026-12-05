import {describe,it,expect} from 'vitest'
import {moveBlock,blockRange} from '../../shared/blockMoves'
import type {Block} from '../../shared/types'
const section=(id:string,level=1):Block=>({id,type:'section',title:id,content:{level}})
const exercise=(id:string):Block=>({id,type:'gaps',title:id,content:{text:'М/а/ма'}})
const blocks=[section('a'),exercise('x'),section('sub',2),exercise('y'),section('b'),exercise('z')]
describe('перенос дерева блоков',()=>{
 it('переносит раздел с полным поддеревом и не мутирует исходник',()=>{
  const result=moveBlock(blocks,'a',{id:'b',placement:'after'})!;expect(result.map(b=>b.id)).toEqual(['b','z','a','x','sub','y']);expect(blocks.map(b=>b.id)).toEqual(['a','x','sub','y','b','z']);expect(blockRange(blocks,'a')).toHaveLength(4)
 })
 it('меняет родителя и сохраняет относительную вложенность',()=>{
  const result=moveBlock(blocks,'a',{id:'b',placement:'inside'})!;expect(result.map(b=>b.id)).toEqual(['b','z','a','x','sub','y']);expect(result.find(b=>b.id==='a')?.content).toEqual({level:2});expect(result.find(b=>b.id==='sub')?.content).toEqual({level:3})
 })
 it('запрещает цикл и глубину больше трёх',()=>{
  expect(moveBlock(blocks,'a',{id:'sub',placement:'inside'})).toBeUndefined();const deep=[...blocks,section('c'),section('d',2),section('e',3)];expect(moveBlock(deep,'a',{id:'d',placement:'inside'})).toBeUndefined();expect(moveBlock(blocks,'x',{id:'z',placement:'inside'})).toBeUndefined()
 })
 it('переносит упражнение между разделами и в корень',()=>{
  expect(moveBlock(blocks,'y',{id:'b',placement:'inside'})!.map(b=>b.id)).toEqual(['a','x','sub','b','z','y']);expect(moveBlock(blocks,'y',{id:'b',placement:'before'})!.map(b=>b.id)).toEqual(['a','x','sub','y','b','z']);expect(moveBlock(blocks,'sub',{id:null,placement:'inside'})!.at(-2)?.content).toEqual({level:1})
 })
 it('сохраняет ID и содержимое при переносе',()=>{
  const result=moveBlock(blocks,'x',{id:'b',placement:'inside'})!;expect(result.find(b=>b.id==='x')).toBe(blocks[1]);expect(result.map(b=>b.id).sort()).toEqual(blocks.map(b=>b.id).sort())
 })
})
