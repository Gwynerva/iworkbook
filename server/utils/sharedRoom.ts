import type { Peer } from 'crossws'
import type { Participant, Role, StudentSummary, ViewportPosition, VisibleBlock } from '#shared/types'
import { blockNumbers } from '#shared/sections'
import { samePosition } from '#shared/viewport'
import { markableLength } from './blockServer'

const observers = new Map<string, Set<Peer>>()

export function watchWorkbook(workbookId: string, peer: Peer) {
  let peers = observers.get(workbookId)
  if (!peers) observers.set(workbookId, peers = new Set())
  peers.add(peer)
}

export function unwatchWorkbook(workbookId: string, peer: Peer) {
  const peers = observers.get(workbookId)
  peers?.delete(peer)
  if (!peers?.size) observers.delete(workbookId)
}

/** Тетрадь удалена: все её вкладки отключаются */
export function closeWorkbook(workbookId: string) {
  for (const copy of copiesOf(workbookId)) closeRoom(copy.id)
  const peers = observers.get(workbookId)
  observers.delete(workbookId)
  for (const peer of peers ?? []) peer.close(4000, 'deleted')
}

const lastTeacherPositions = new Map<string, ViewportPosition>()
export function rememberTeacherPosition(copyId: string, viewport: ViewportPosition) { if (viewport.primary) lastTeacherPositions.set(copyId, viewport) }
export function forgetTeacherPosition(copyId: string) { lastTeacherPositions.delete(copyId) }

/**
 * Позиция в копии в том виде, в каком её можно хранить и показывать ученику: только блоки, которые он видит
 * (в основной части — нескрытые, в ДЗ — его задания), с проверенными полями. Главное место — присланное,
 * если оно среди видимых, иначе первое видимое.
 */
export function normalizeViewport(copy: Copy, raw: unknown): ViewportPosition {
  const access = copyAccess(copy)
  const codes = blockNumbers(access.blocks)
  const homework = studentHomework(copy)
  const one = (value: unknown): VisibleBlock | undefined => {
    const v = value as Partial<VisibleBlock> | null
    if (!v || typeof v !== 'object' || typeof v.blockId !== 'string') return
    if (v.scope === 'homework' && !v.blockId && homework.some(h => h.id === v.hwId && !h.blockId)) {
      return { blockId: '', hwId: v.hwId, scope: 'homework', progress: Math.min(1, Math.max(0, Number(v.progress) || 0)) }
    }
    const block = access.byId.get(v.blockId)
    if (!block || !access.canSee(block.id)) return
    const scope = v.scope
    if (scope !== 'main' && scope !== 'homework') return
    if (scope === 'main' ? access.hidden(block.id) : !homework.some((h) => h.id === v.hwId && h.blockId === block.id)) return
    const parsed = access.parsed.get(block.id)
    const o = v.offset
    const length = o?.kind === 'field'
      ? (block.type === 'editing' || block.type === 'fillTable' || block.type === 'stress' ? parsed?.doc.keys.length ?? 0 : block.type === 'essay' ? 1 : block.type === 'dictation' ? parsed?.doc.pairs?.length ?? 0 : 0)
      : markableLength(block, parsed)
    const offset = o && (o.kind === 'token' || o.kind === 'text' || o.kind === 'field') && Number.isInteger(o.value) && o.value >= 0 && o.value < length ? { kind: o.kind, value: o.value } : undefined
    return { blockId: block.id, code: codes.get(block.id), scope, ...(scope === 'homework' ? { hwId: v.hwId } : {}), progress: Math.min(1, Math.max(0, Number(v.progress) || 0)), offset }
  }
  const r = raw as { blocks?: unknown; primary?: unknown; focus?: {target?: unknown; at?: number} } | null
  const blocks = (Array.isArray(r?.blocks) ? r.blocks.slice(0, 128) : []).map(one).filter((b): b is VisibleBlock => !!b)
  const candidate = one(r?.primary)
  const target = one(r?.focus?.target)
  const at = r?.focus?.at
  const focus = target && typeof at === 'number' && Number.isFinite(at) && at > 0 ? { target, at: Math.min(Date.now(), at) } : undefined
  const focused = blocks.find(b => focus && samePosition(b, focus.target))
  const primary = candidate && blocks.some(b => samePosition(b, candidate)) ? candidate : undefined
  return { blocks, ...(focus && { focus }), primary: focused && (!primary || !samePosition(focused, primary)) ? focused : primary ?? blocks[0] }
}

/** Ученики тетради и их сводки — один раз на рассылку присутствия */
interface Room { copies: Map<string, Copy>; summaries: Map<string, StudentSummary> }
function roomOf(workbookId: string): Room {
  const copies = new Map(copiesOf(workbookId).map((c) => [c.id, c]))
  const summaries = new Map([...copies.values()].map((c) => [c.id, studentSummary(c, latestStudentActivity(workbookId, c.id, c.last_active_at))]))
  return { copies, summaries }
}

export function workbookParticipants(workbookId: string, viewerRole: Role = 'teacher', viewerCopyId?: string, room = roomOf(workbookId)): Participant[] {
  const groups = new Map<string, Peer[]>()
  for (const peer of observers.get(workbookId) ?? []) {
    const id = peerRole(peer) === 'teacher' ? 'teacher' : peerState(peer).copyId
    if (!id || (viewerRole === 'student' && id !== 'teacher' && id !== viewerCopyId)) continue
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id)!.push(peer)
  }
  if (viewerRole === 'student' && viewerCopyId && lastTeacherPositions.has(viewerCopyId) && !groups.has('teacher')) groups.set('teacher', [])
  const live = (p: Peer) => peerPresence(p).active && isFresh(p)
  return [...groups.entries()].flatMap(([id, tabs]): Participant[] => {
    const role = id === 'teacher' ? 'teacher' : 'student'
    // Ученику важна только вкладка учителя, где открыта его панель
    const relevant = role === 'teacher' && viewerRole === 'student' ? tabs.filter((p) => subscriptions(p).includes(viewerCopyId!) && !!peerState(p).panelPositions?.[viewerCopyId!]) : tabs
    const position = (p: Peer) => role === 'teacher' && viewerCopyId ? peerState(p).panelPositions?.[viewerCopyId] : peerPresence(p).viewport
    const best = [...relevant].sort((a, b) => Number(live(b)) - Number(live(a)) || (position(b)?.focus?.at ?? 0) - (position(a)?.focus?.at ?? 0) || (peerState(b).seen ?? 0) - (peerState(a).seen ?? 0))[0]
    const active = !!best && live(best)
    const copy = role === 'student' ? room.copies.get(id) : undefined
    if (role === 'student' && !copy) return []
    const summary = copy && room.summaries.get(copy.id)
    const stored = role === 'teacher' && viewerCopyId ? (active && best ? position(best) : lastTeacherPositions.get(viewerCopyId) ?? (best && position(best))) : best ? peerPresence(best).viewport : undefined
    const viewerCopy = viewerCopyId ? room.copies.get(viewerCopyId) : undefined
    const viewport = viewerRole === 'student' && role === 'teacher' ? (stored && viewerCopy ? normalizeViewport(viewerCopy, stored) : undefined) : stored
    return [{ id, role, name: role === 'teacher' ? 'Учитель' : copy!.alias, active, lastActiveAt: summary?.lastActiveAt || undefined, progress: summary?.progress, activity: best ? peerPresence(best).activity : undefined, last: !active, withYou: role === 'teacher' && viewerRole === 'student' ? !!best : undefined, viewport }]
  })
}

export function latestStudentActivity(workbookId: string, copyId: string, fallback: number | null = null) {
  let at = fallback || 0
  for (const peer of observers.get(workbookId) ?? []) {
    const state = peerState(peer)
    if (state.copyId === copyId && state.role === 'student') at = Math.max(at, Number(state.lastInteractionAt) || 0)
  }
  return at || null
}

/** Строка ученика в списках учителя: сводка, имя, ссылка и в сети ли он */
export function studentRow(copy: Copy) {
  return { ...studentSummary(copy, latestStudentActivity(copy.workbook_id, copy.id, copy.last_active_at)), alias: copy.alias, linkCode: copy.link_code, online: isOnline(copy.id, 'student') }
}

function sendParticipants(workbookId: string) {
  const peers = [...(observers.get(workbookId) ?? [])]
  if (!peers.length) return
  const room = roomOf(workbookId)
  const summaries = [...room.summaries.values()]
  for (const peer of peers) {
    const role = peerRole(peer)
    sendTo(peer, { t: 'participants', participants: workbookParticipants(workbookId, role, peerState(peer).copyId, room) })
    if (role === 'teacher') sendTo(peer, { t: 'summaries', summaries })
  }
}

// Изменения часто идут пачкой (ответ, «Готово», пульс): присутствие рассылается один раз после них
const pending = new Set<string>()
export function broadcastParticipants(workbookId: string) {
  if (pending.has(workbookId)) return
  pending.add(workbookId)
  queueMicrotask(() => {
    pending.delete(workbookId)
    try { sendParticipants(workbookId) } catch (error) { console.error('[participants]', error) }
  })
}

export function expirePresence() { for (const id of observers.keys()) broadcastParticipants(id) }

export function broadcastWorkbook(workbookId: string) {
  for (const peer of observers.get(workbookId) ?? []) if (!peerState(peer).copyId) sendTo(peer, { t: 'workbookChanged' })
  for (const copy of copiesOf(workbookId)) broadcastState(copy.id)
}
