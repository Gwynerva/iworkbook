import { blockDefinition, createBlock } from '#shared/blocks/registry'
import type { Score } from '#shared/exercise'
import type { Block, BlockType } from '#shared/types'

/** Новый пустой блок с подходящим заголовком */
export function newBlock(type: BlockType): Block {
  return createBlock(type, crypto.randomUUID())
}

/** Итог упражнения для учителя: «верно 3 из 5, ошибок 1» (слово — из реестра типа) */
export function scoreLabel(type: BlockType, score: Score) {
  return `${blockDefinition(type).scoreWord ?? 'верно'} ${score.correct} из ${score.total}${score.wrong ? `, ошибок ${score.wrong}` : ''}`
}
