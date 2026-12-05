import type { Peer } from 'crossws'
import type { Presence, Role, ServerMessage, ViewportPosition } from '#shared/types'

/** Что сервер помнит о подключении (peer.context) */
export interface PeerState {
  role?: Role
  workbookId?: string
  /** Ученик: его копия */
  copyId?: string
  /** Учитель: хеш токена сессии, она перепроверяется на каждое сообщение */
  session?: string
  /** Учитель: копии учеников, открытые в панелях */
  subscriptions?: string[]
  /** Учитель: где он в каждой открытой панели */
  panelPositions?: Record<string, ViewportPosition>
  presence?: Presence
  /** Когда вкладка последний раз давала о себе знать */
  seen?: number
  /** Ученик: когда последний раз что-то делал */
  lastInteractionAt?: number
}

export function peerState(peer: Peer): PeerState {
  return peer.context as PeerState
}

export function subscriptions(peer: Peer): string[] {
  return peerState(peer).subscriptions ?? []
}

/** Вкладка присылала пульс недавно: её присутствие ещё в силе */
const FRESH_MS = 15_000
export function isFresh(peer: Peer) {
  return Date.now() - (peerState(peer).seen ?? 0) < FRESH_MS
}

// Комната = одна копия тетради. В ней сидят учитель и ученик (возможно, с нескольких вкладок).
const rooms = new Map<string, Set<Peer>>()

export function joinRoom(copyId: string, peer: Peer) {
  let room = rooms.get(copyId)
  if (!room) rooms.set(copyId, (room = new Set()))
  room.add(peer)
}

export function leaveRoom(copyId: string, peer: Peer) {
  const room = rooms.get(copyId)
  room?.delete(peer)
  if (room && !room.size) rooms.delete(copyId)
}

export function peerRole(peer: Peer): Role {
  return peerState(peer).role as Role
}

function sendAuthorized(peer: Peer, data: string) {
  if (peerRole(peer) === 'teacher' && !isSession(peerState(peer).session)) {
    peer.close(4001, 'unauthorized')
    return
  }
  peer.send(data)
}

export function sendTo(peer: Peer, msg: ServerMessage) {
  sendAuthorized(peer, JSON.stringify(msg))
}

/** Отправить каждому участнику сообщение, собранное для его роли (для каждой роли — один раз) */
function broadcast(copyId: string, build: (role: Role) => ServerMessage | undefined) {
  const room = rooms.get(copyId)
  if (!room) return
  const cache = new Map<Role, string | undefined>()
  for (const peer of room) {
    const role = peerRole(peer)
    if (!cache.has(role)) {
      const msg = build(role)
      cache.set(role, msg && JSON.stringify(msg))
    }
    const data = cache.get(role)
    if (data) sendAuthorized(peer, data)
  }
}

export function broadcastState(copyId: string) {
  if (!rooms.has(copyId)) return
  const copy = findCopy(copyId)
  if (!copy) return
  broadcast(copyId, (role) => ({ t: 'state', state: buildState(copy, role) }))
}

export function broadcastBlock(copyId: string, blockId: string) {
  if (!rooms.has(copyId)) return
  const copy = findCopy(copyId)
  if (!copy) return
  const { byId, parsed } = copyBlocks(copy)
  const block = byId.get(blockId)
  if (!block) return
  broadcast(copyId, (role) =>
    role === 'student' && !studentCanSee(copy, blockId)
      ? undefined
      : { t: 'block', copyId, blockId, state: blockState(copy, block, parsed.get(blockId), role) },
  )
}

/** Ссылка ученика сменилась: открытые по старой ссылке вкладки отключаются, панели учителя остаются */
export function disconnectStudents(copyId: string) {
  const room = rooms.get(copyId)
  for (const peer of room ?? []) {
    if (peerRole(peer) !== 'student') continue
    room!.delete(peer)
    peer.close(4000, 'deleted')
  }
  if (room && !room.size) rooms.delete(copyId)
}

/** Копия удалена: ученик отключается, у учителя её панель закрывается */
export function closeRoom(copyId: string) {
  forgetTeacherPosition(copyId)
  for (const peer of rooms.get(copyId) ?? []) {
    if (peerRole(peer) === 'student') peer.close(4000, 'deleted')
    else {
      peerState(peer).subscriptions = subscriptions(peer).filter((id) => id !== copyId)
      sendTo(peer, { t: 'closed', copyId })
    }
  }
  rooms.delete(copyId)
}

export function isOnline(copyId: string, role: Role) {
  return [...(rooms.get(copyId) ?? [])].some((p) => peerRole(p) === role)
}

// ---------- присутствие: где курсор, открыта ли вкладка ----------
// Хранится только в памяти: после перезапуска сервера клиенты присылают его заново.

export function peerPresence(peer: Peer): Presence {
  return peerState(peer).presence ?? { online: true, active: true }
}

export function updatePresence(peer: Peer, patch: Partial<Presence>) {
  const state = peerState(peer)
  state.presence = { ...peerPresence(peer), ...patch, online: true }
  state.seen = Date.now()
}
