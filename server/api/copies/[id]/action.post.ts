import type { FeedbackMode } from '#shared/types'
import type { HomeworkFields } from '~~/server/utils/copies'

type Action =
  | { type: 'hide'; blockId: string; hidden: boolean }
  | { type: 'feedback'; blockId: string; mode: FeedbackMode }
  | { type: 'comment'; blockId: string; text: string }
  | { type: 'hwAdd'; blockId: string; due?: string | null; group?: string; note?: string }
  | { type: 'hwText'; text: string; links?: unknown; due?: string | null; group?: string }
  | { type: 'hwEdit'; hwId: string; links?: unknown; due?: string | null; group?: string; note?: string; text?: string }
  | { type: 'hwMove'; hwId: string; targetId?: string | null; place?: 'before' | 'after'; due?: string | null; group?: string }
  | { type: 'hwMoveDate'; from: string | null; to: string; undoneOnly?: boolean }
  | { type: 'hwDateNote'; due: string; text: string }
  | { type: 'hwNote'; text: string }
  | { type: 'hwRemove'; hwId: string }
  | { type: 'hwMoveGroup'; due: string | null; group: string; target: string; place?: 'before' | 'after' }
  | { type: 'hwDateHidden'; due: string | null; hidden: boolean }
  | { type: 'rename'; alias: string }
  | { type: 'relink' }
  | { type: 'delete' }

// Все действия учителя с копией ученика. После изменения всем открытым вкладкам уходит новое состояние.
export default defineEventHandler(async (event) => {
  requireTeacher(event)
  const a = bodyObject<Action>(await readBody(event)) as Action
  // Копия читается после тела запроса: между ними её могли изменить другие запросы
  const copy = getCopy(getRouterParam(event, 'id')!)
  const block = 'blockId' in a ? copyBlocks(copy).byId.get(a.blockId) : undefined
  if ('blockId' in a && !block) throw httpError(404, 'Блок не найден')
  const hw = 'hwId' in a ? copy.settings.homework.find((h) => h.id === a.hwId) : undefined
  if ('hwId' in a && !hw) throw httpError(404, 'Задание ДЗ не найдено')
  const db = useDb()

  switch (a.type) {
    case 'hide':
      copy.settings.hidden = copy.settings.hidden.filter((id) => id !== a.blockId)
      if (a.hidden) copy.settings.hidden.push(a.blockId)
      break
    case 'feedback':
      if (!['off', 'highlight', 'autocorrect'].includes(a.mode)) throw httpError(400, 'Неизвестный режим проверки')
      copy.settings.feedback[a.blockId] = a.mode
      break
    case 'comment':
      if (block!.type === 'section') throw httpError(400, 'Комментарий пишется к заданию или теории')
      setComment(copy, a.blockId, a.text)
      break
    case 'hwAdd':
      if (!a.due) throw httpError(400, 'Выберите дату занятия')
      addHomework(copy, a.blockId, { due: a.due, group: a.group, note: a.note })
      break
    case 'hwText':
      if (!a.due) throw httpError(400, 'Выберите дату занятия')
      addHomeworkText(copy, { text: a.text, links: a.links, due: a.due, group: a.group })
      break
    case 'hwEdit': {
      const fields: HomeworkFields = {}
      for (const key of ['due', 'group', 'note', 'text'] as const) if (key in a) fields[key] = a[key]
      if ('links' in a) fields.links = a.links
      editHomework(hw!, fields)
      break
    }
    case 'hwMove':
      moveHomework(copy, hw!, { targetId: a.targetId, place: a.place, due: a.due, group: a.group })
      break
    case 'hwMoveDate':
      moveHomeworkDate(copy, a.from, a.to, a.undoneOnly === true)
      break
    case 'hwDateNote':
      setHomeworkDateNote(copy, a.due, a.text)
      break
    case 'hwNote':
      setHomeworkNote(copy, a.text)
      break
    case 'hwRemove':
      copy.settings.homework = copy.settings.homework.filter((h) => h.id !== a.hwId)
      break
    case 'hwMoveGroup':
      moveHomeworkGroup(copy, a.due, a.group, a.target, a.place === 'after' ? 'after' : 'before')
      break
    case 'hwDateHidden':
      setHomeworkDateHidden(copy, a.due, a.hidden === true)
      break
    case 'rename': {
      const alias = stringInput(a.alias, 80)
      if (!alias) throw httpError(400, 'Укажите подпись')
      db.prepare('UPDATE copies SET alias = ? WHERE id = ?').run(alias, copy.id)
      // Имя в ленте и шапках панелей у всех вкладок учителя; broadcastWorkbook рассылает и состояния копий
      broadcastWorkbook(copy.workbook_id)
      broadcastParticipants(copy.workbook_id)
      return { ok: true }
    }
    case 'relink':
      // Старая ссылка перестаёт работать: открытые по ней вкладки ученика отключаются, панели учителя остаются
      db.prepare('UPDATE copies SET link_code = ? WHERE id = ?').run(newLinkCode(), copy.id)
      disconnectStudents(copy.id)
      broadcastWorkbook(copy.workbook_id)
      return { ok: true }
    case 'delete':
      closeRoom(copy.id)
      db.prepare('DELETE FROM copies WHERE id = ?').run(copy.id)
      broadcastWorkbook(copy.workbook_id)
      return { ok: true }
    default:
      throw httpError(400, 'Неизвестное действие')
  }

  saveSettings(copy)
  broadcastState(copy.id)
  broadcastParticipants(copy.workbook_id)
  return { ok: true }
})
