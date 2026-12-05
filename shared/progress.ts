import { isExercise } from './exercise'
import { groupSections } from './sections'
import type { CopyState } from './types'

/** Statistics group the full accessible material, including blocks available only through homework. */
export function sectionSummaries(state: CopyState | null) {
  if(!state)return []
  const homework=new Set(state.homework.map(h=>h.blockId))
  const exercises=state.blocks.filter(b=>isExercise(b.type)&&(!b.hidden||homework.has(b.id)))
  return groupSections(state.blocks).sections.filter(s=>s.level===1).map(s=>{
    const ids=new Set(s.blockIds),list=exercises.filter(b=>ids.has(b.id))
    const done=list.filter(b=>state.states[b.id]?.done).length
    return {...s,total:list.length,done,percent:list.length?Math.round(done/list.length*100):0}
  })
}
