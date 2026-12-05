import { isExercise as isExerciseType } from '#shared/exercise'
import { safeWritingHtml } from '../utils/safeHtml'
import { markableLength } from '../utils/blockServer'
import type { ViewportPosition } from '#shared/types'
import { HIGHLIGHT_COLORS, type ClientMessage } from '#shared/types'

// Учитель: /_ws?workbook=<id> (нужна сессия). Ученик: /_ws?code=<код ссылки>.
// Без параметров — только проверка связи (ping → pong).
export default defineWebSocketHandler({
  upgrade(request) {
    const url = new URL(request.url, 'http://localhost')
    const origin = request.headers.get('origin')
    if (origin) {
      try { if (new URL(origin).host !== url.host) return new Response('Чужой источник', { status: 403 }) }
      catch { return new Response('Неверный источник', { status: 403 }) }
    }
    const workbookParam = url.searchParams.get('workbook')
    const code = url.searchParams.get('code')
    const context = request.context as PeerState
    if (workbookParam) {
      const session = teacherSession(request.headers.get('cookie'))
      if (!session) return new Response('Нужно войти', { status: 401 })
      if (!useDb().prepare('SELECT id FROM workbooks WHERE id = ?').get(workbookParam)) return new Response('Тетрадь не найдена', { status: 404 })
      Object.assign(context, { workbookId: workbookParam, role: 'teacher', session })
    } else if (code) {
      const copy = findCopyByCode(code)
      if (!copy) return new Response('Ссылка недействительна', { status: 404 })
      Object.assign(context, { workbookId: copy.workbook_id, copyId: copy.id, role: 'student' })
    }
  },

  open(peer) {
    const { copyId, workbookId } = peerState(peer)
    if (!workbookId) return
    updatePresence(peer, {})
    watchWorkbook(workbookId, peer)
    broadcastParticipants(workbookId)
    if (!copyId) return
    joinRoom(copyId, peer)
    const copy = findCopy(copyId)
    if (!copy) return
    sendTo(peer, { t: 'state', state: buildState(copy, peerRole(peer)) })
  },

  close(peer) {
    const { copyId, workbookId, lastInteractionAt } = peerState(peer)
    if (copyId && peerRole(peer) === 'student' && lastInteractionAt) useDb().prepare('UPDATE copies SET last_active_at = MAX(COALESCE(last_active_at, 0), ?) WHERE id = ?').run(lastInteractionAt, copyId)
    if (workbookId) { unwatchWorkbook(workbookId, peer); broadcastParticipants(workbookId) }
    for (const id of subscriptions(peer)) leaveRoom(id, peer)
    if (copyId) leaveRoom(copyId, peer)
  },

  message(peer, message) {
    const state = peerState(peer)
    let copyId = state.copyId
    const workbookId = state.workbookId
    if (!workbookId) { if (message.text() === 'ping') peer.send('pong'); return }
    const role = peerRole(peer)
    // Учитель мог выйти или сменить пароль: сессия перепроверяется на каждое сообщение
    if (role === 'teacher' && !isSession(state.session)) return peer.close(4001, 'unauthorized')
    let msg: ClientMessage & { copyId?: string }
    try { msg = JSON.parse(message.text()) } catch { return }
    if (!msg || typeof msg !== 'object') return
    const ownCopy = (id: unknown) => typeof id === 'string' && findCopy(id)?.workbook_id === workbookId
    if (role === 'teacher' && msg.t === 'subscribe') {
      if (!Array.isArray(msg.copies) || msg.copies.length > 6) return
      const ids = [...new Set(msg.copies)].filter(ownCopy)
      for (const id of subscriptions(peer)) if (!ids.includes(id)) leaveRoom(id, peer)
      state.subscriptions = ids
      for (const id of ids) { joinRoom(id, peer); sendTo(peer, { t: 'state', state: buildState(getCopy(id), 'teacher') }) }
      broadcastParticipants(workbookId)
      return
    }
    if (role === 'teacher' && msg.copyId) {
      if (!subscriptions(peer).includes(msg.copyId) || !ownCopy(msg.copyId)) return
      copyId = msg.copyId
    }
    if (msg.t === 'pulse') {
      const activity = ['reading', 'interacting', 'idle'].includes(msg.activity) ? msg.activity : 'idle'
      updatePresence(peer, { active: msg.active === true, activity })
      if (!copyId) {
        // Учитель в ленте занятия: позиции в каждой открытой панели
        const positions: Record<string, ViewportPosition> = {}
        for (const panel of (Array.isArray(msg.panels) ? msg.panels : []).slice(0, 6)) {
          if (!panel || typeof panel.copyId !== 'string' || !subscriptions(peer).includes(panel.copyId)) continue
          const copy = findCopy(panel.copyId)
          if (!copy || copy.workbook_id !== workbookId) continue
          const viewport = normalizeViewport(copy, panel.viewport)
          if (!viewport.primary && !viewport.focus) continue
          positions[panel.copyId] = viewport
          if (msg.active) rememberTeacherPosition(panel.copyId, viewport)
        }
        state.panelPositions = positions
        broadcastParticipants(workbookId)
        return
      }
      const copy = findCopy(copyId)
      if (!copy) return peer.close(4000, 'deleted')
      const viewport = normalizeViewport(copy, msg.viewport)
      if (role === 'teacher') rememberTeacherPosition(copyId, viewport)
      if (role === 'student' && msg.active && msg.activity === 'interacting') {
        state.lastInteractionAt = Date.now()
        useDb().prepare('UPDATE copies SET last_active_at = ? WHERE id = ? AND (last_active_at IS NULL OR last_active_at < ?)').run(Date.now(), copyId, Date.now() - 30000)
      }
      updatePresence(peer, { viewport })
      broadcastParticipants(workbookId)
      return
    }
    if (!copyId) return
    const copy = findCopy(copyId)
    if (!copy) return peer.close(4000, 'deleted')
    if (msg.t === 'answer') {
      const error = validateAnswer(copy, role, msg.blockId, msg.key, msg.value)
      if (error) {
        sendTo(peer, { t: 'error', message: error })
        sendTo(peer, { t: 'state', state: buildState(copy, role) })
        return
      }
      // Поля общие: ученик и учитель видят правки друг друга сразу
      const type = copyBlocks(copy).byId.get(msg.blockId)?.type
      const value = (type === 'editing' || type === 'fillTable') && typeof msg.value === 'string'
        ? safeWritingHtml(msg.value) : msg.value
      saveAnswer(copy.id, msg.blockId, msg.key, value, role)
      broadcastState(copy.id)
    } else if (msg.t === 'highlight') {
      const { byId, parsed } = copyBlocks(copy)
      const block = byId.get(msg.blockId)
      const length = block ? markableLength(block, parsed.get(msg.blockId)) : 0
      if (!block || !length || (role === 'student' && (!studentCanSee(copy, msg.blockId) || isLocked(copy, block.id)))) return
      if (msg.color !== null && !HIGHLIGHT_COLORS.includes(msg.color)) return
      if (!Number.isInteger(msg.from) || !Number.isInteger(msg.to) || msg.from < 0 || msg.to <= msg.from || msg.to > length) return
      saveHighlights(copy.id, msg.blockId, msg.from, msg.to, msg.color)
      broadcastBlock(copy.id, msg.blockId)
    } else if (msg.t === 'reset') {
      const block = copyBlocks(copy).byId.get(msg.blockId ?? '')
      if (!block || !isExerciseType(block.type)) return
      if (role === 'student' && (!studentCanSee(copy, block.id) || isLocked(copy, block.id))) {
        sendTo(peer, { t: 'error', message: 'Упражнение засчитано. Чтобы начать заново, учитель снимает «Готово»' })
        return
      }
      resetBlock(copy, block.id)
      broadcastState(copy.id)
      broadcastParticipants(workbookId)
    } else if (msg.t === 'done' && role === 'teacher' && typeof msg.done === 'boolean') {
      // «Готово» ставит и снимает только учитель
      const block = copyBlocks(copy).byId.get(msg.blockId ?? '')
      if (!block || !isExerciseType(block.type)) return
      try {
        setDone(copy.id, block.id, msg.done)
        broadcastState(copy.id)
        broadcastParticipants(workbookId)
      } catch (e) { sendTo(peer, { t: 'error', message: e instanceof Error ? e.message : 'Не удалось сохранить' }) }
    } else if (msg.t === 'hwDone' && typeof msg.done === 'boolean' && typeof msg.hwId === 'string') {
      // «Сделано» в ДЗ — пометка для себя: её ставит и ученик, и учитель
      try {
        if (!setHomeworkDone(copy, msg.hwId, msg.done, role)) return
        broadcastState(copy.id)
        broadcastParticipants(workbookId)
      } catch (e) { sendTo(peer, { t: 'error', message: e instanceof Error ? e.message : 'Не удалось сохранить' }) }
    }
  },
})
