import { homeworkLinks } from '../../shared/homeworkLinks'
import { vowel } from '#shared/exercises/stress'
import { anchorsFrom, materialize, nextOwnNumber, normalizeCopyBlocks } from '#shared/blocks/copy'
import { applyHighlight } from '#shared/annotations'
import { canonical, sameContent } from '#shared/blocks/canonical'
import { sectionLevel } from '#shared/blocks/registry'
import { isStudentColor, pickStudentColor } from '#shared/students'
import { transaction } from './transaction'
import { httpError } from './errors'
import { secureBlock, viewContent } from './blockServer'
import { randomInt, randomUUID } from 'node:crypto'
import {
  parseExercise,
  evaluate,
  expectedValue,
  isExercise,
  isValidAnswer,
  isUnchecked,
  score,
  type ExerciseType,
  type Parsed,
  type Verdict,
} from '#shared/exercise'
import { blockNumbers, groupSections, type SectionInfo } from '#shared/sections'
import { groupTitle, homeworkPending, isDate, localDate } from '#shared/homework'
import type {
  Block,
  BlockState,
  CopyBlock,
  CopySettings,
  CopyState,
  ExerciseContent,
  FeedbackMode,
  HighlightColor,
  HighlightRange,
  HomeworkItem,
  Role,
  ViewBlock,
  StudentSummary,
} from '#shared/types'

export interface CopyRow {
  id: string
  workbook_id: string
  alias: string
  link_code: string
  last_active_at: number | null
  settings_json: string
  /** Растёт с каждым изменением состава копии: защищает от перезаписи из другой вкладки */
  version: number
  created_at: number
}

export interface Copy extends Omit<CopyRow, 'settings_json'> {
  settings: CopySettings
}

function toCopy(row: CopyRow): Copy {
  const { settings_json, ...rest } = row
  return { ...rest, settings: JSON.parse(settings_json) as CopySettings }
}

export function findCopy(id: string): Copy | undefined {
  const row = useDb().prepare('SELECT * FROM copies WHERE id = ?').get(id) as CopyRow | undefined
  return row && toCopy(row)
}

export function getCopy(id: string): Copy {
  const c = findCopy(id)
  if (!c) throw httpError(404, 'Копия не найдена')
  return c
}

export function findCopyByCode(code: string): Copy | undefined {
  const row = useDb().prepare('SELECT * FROM copies WHERE link_code = ?').get(code) as CopyRow | undefined
  return row && toCopy(row)
}

/** Все копии тетради в порядке добавления — одним запросом */
export function copiesOf(workbookId: string): Copy[] {
  return (useDb().prepare('SELECT * FROM copies WHERE workbook_id = ? ORDER BY created_at').all(workbookId) as unknown as CopyRow[]).map(toCopy)
}

export function saveSettings(copy: Copy) {
  useDb().prepare('UPDATE copies SET settings_json = ? WHERE id = ?').run(JSON.stringify(copy.settings), copy.id)
}

// Без похожих символов (0/o, 1/l/i), чтобы ссылку можно было продиктовать
const CODE_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'

export function newLinkCode(): string {
  const stmt = useDb().prepare('SELECT 1 FROM copies WHERE link_code = ?')
  for (;;) {
    let code = ''
    for (let i = 0; i < 8; i++) code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
    if (!stmt.get(code)) return code
  }
}

/**
 * Цвета учеников тетради: у кого цвета ещё нет (созданы до палитры), получают его по порядку добавления —
 * самый редкий в тетради и самый далёкий по оттенку от занятых. Выбор сохраняется.
 */
export function ensureStudentColors(workbookId: string) {
  const copies = copiesOf(workbookId)
  const used = copies.map((c) => c.settings.color).filter(isStudentColor)
  for (const c of copies) {
    if (isStudentColor(c.settings.color)) continue
    c.settings.color = pickStudentColor(used)
    used.push(c.settings.color)
    saveSettings(c)
  }
}

/** Ученики тетради в порядке ленты занятия: заданный учителем порядок, затем по дате добавления */
export function orderedCopies(workbookId: string): Copy[] {
  const key = (c: Copy) => (typeof c.settings.order === 'number' ? c.settings.order : Number.POSITIVE_INFINITY)
  return copiesOf(workbookId).map((c, i) => ({ c, k: key(c), i })).sort((a, b) => a.k - b.k || a.i - b.i).map((r) => r.c)
}

export function createCopy(workbookId: string, alias: string): string {
  const id=randomUUID()
  const used=copiesOf(workbookId).map(c=>c.settings.color).filter(isStudentColor)
  const settings: CopySettings={hidden:[],feedback:{},homework:[],homeworkNotes:{},homeworkNote:'',homeworkHiddenDates:[],blocks:[],comments:{},color:pickStudentColor(used)}
  useDb().prepare('INSERT INTO copies (id,workbook_id,alias,link_code,settings_json,created_at) VALUES (?,?,?,?,?,?)').run(id,workbookId,alias,newLinkCode(),JSON.stringify(settings),Date.now())
  return id
}

// ---------- ответы и прогресс ----------
// Данные ученика привязаны к блоку: (copy_id, block_id). Если содержимое блока потом меняется,
// данные уезжают на его прежнюю версию «С» (см. reconcileCopy), поэтому редакции здесь не нужны.

export function loadAnswers(copyId: string, blockId: string): Record<string, unknown> {
  const rows = useDb()
    .prepare("SELECT item_key, value_json FROM answers WHERE copy_id = ? AND block_id = ? AND value_json != 'null'")
    .all(copyId, blockId) as { item_key: string; value_json: string }[]
  return Object.fromEntries(rows.map((r) => [r.item_key, JSON.parse(r.value_json)]))
}

export function loadDone(copyId: string, blockId: string): boolean {
  const row = useDb().prepare('SELECT done FROM block_progress WHERE copy_id = ? AND block_id = ?').get(copyId, blockId) as { done: number } | undefined
  return !!row?.done
}

function touchProgress(copyId: string, blockId: string) {
  useDb()
    .prepare('INSERT INTO block_progress (copy_id, block_id, started_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING')
    .run(copyId, blockId, Date.now())
}

export function setDone(copyId: string, blockId: string, done: boolean) {
  touchProgress(copyId, blockId)
  useDb()
    .prepare('UPDATE block_progress SET done = ?, done_at = ? WHERE copy_id = ? AND block_id = ?')
    .run(done ? 1 : 0, done ? Date.now() : null, copyId, blockId)
}

export function saveAnswer(copyId: string, blockId: string, key: string, value: unknown, by: Role) {
  touchProgress(copyId, blockId)
  useDb().prepare(
    `INSERT INTO answers (copy_id, block_id, item_key, value_json, by, updated_at) VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT (copy_id, block_id, item_key) DO UPDATE SET value_json = excluded.value_json, by = excluded.by, updated_at = excluded.updated_at`,
  ).run(copyId, blockId, key, JSON.stringify(value ?? null), by, Date.now())
}

export function loadHighlights(copyId: string, blockId: string): HighlightRange[] {
  const row = useDb().prepare('SELECT words_json FROM highlights WHERE copy_id = ? AND block_id = ?').get(copyId, blockId) as { words_json: string } | undefined
  const ranges: unknown = row ? JSON.parse(row.words_json) : []
  return Array.isArray(ranges) ? ranges : []
}

/** Закрасить отрезок [from, to) размечаемого текста блока или стереть пометки на нём (color = null) */
export function saveHighlights(copyId: string, blockId: string, from: number, to: number, color: HighlightColor | null) {
  const map = applyHighlight(loadHighlights(copyId, blockId), from, to, color)
  useDb()
    .prepare(
      `INSERT INTO highlights (copy_id, block_id, words_json) VALUES (?, ?, ?)
       ON CONFLICT (copy_id, block_id) DO UPDATE SET words_json = excluded.words_json`,
    )
    .run(copyId, blockId, JSON.stringify(map))
}

// ---------- что видит учитель и что ученик ----------

/** Полный состав копии: мастер-блоки и собственные блоки копии на своих местах */
const materialCache = new WeakMap<Copy, { master: string; own: string; value: ReturnType<typeof material<CopyBlock>> }>()
export function copyBlocks(copy: Copy) {
  const master = getWorkbook(copy.workbook_id).doc_json, own = JSON.stringify(copy.settings.blocks)
  const cached = materialCache.get(copy)
  if (cached?.master === master && cached.own === own) return cached.value
  const value = material(materialize(JSON.parse(master), copy.settings.blocks))
  materialCache.set(copy, { master, own, value })
  return value
}

/** ДЗ, которое видит ученик: без дат, скрытых учителем */
export function studentHomework(copy: Copy) {
  const hidden = copy.settings.homeworkHiddenDates
  return hidden.length ? copy.settings.homework.filter((h) => !hidden.includes(h.due ?? '')) : copy.settings.homework
}

/**
 * Состав копии вместе с разделами и видимостью блоков. Считается один раз на построение состояния или сводки:
 * hidden(id) — скрыт сам блок или весь его раздел; canSee(id) — блок доступен ученику: включён учителем
 * или попал в видимое ему домашнее задание.
 */
export function copyAccess(copy: Copy) {
  const composed = copyBlocks(copy)
  const { sections, sectionOf } = groupSections(composed.blocks)
  const sectionById = new Map(sections.map((s) => [s.id, s]))
  const marked = new Set(copy.settings.hidden)
  const hiddenIds = new Set<string>()
  for (const b of composed.blocks) {
    for (let s = sectionOf.get(b.id) ?? null; s; s = sectionById.get(s)?.parentId ?? null) {
      if (marked.has(s)) { hiddenIds.add(b.id); break }
    }
  }
  const assigned = new Set(studentHomework(copy).map((h) => h.blockId))
  const hidden = (id: string) => marked.has(id) || hiddenIds.has(id)
  return {
    ...composed,
    /** Раздел, в котором стоит блок (у раздела — он сам) */
    section: (blockId: string): SectionInfo | undefined => sectionById.get(sectionOf.get(blockId) ?? ''),
    hidden,
    canSee: (id: string) => !hidden(id) || assigned.has(id),
  }
}
export type CopyAccess = ReturnType<typeof copyAccess>

/** Доступен ли блок ученику — для одиночной проверки; в циклах — copyAccess */
export function studentCanSee(copy: Copy, blockId: string) {
  return copyAccess(copy).canSee(blockId)
}

function feedbackOf(copy: Copy, block: Block): FeedbackMode {
  return copy.settings.feedback[block.id] ?? 'off'
}

function viewBlock(copy: Copy, access: CopyAccess, block: CopyBlock, role: Role): ViewBlock {
  const parsed = access.parsed.get(block.id)
  const v: ViewBlock = {
    id: block.id,
    type: block.type,
    title: block.title,
    feedback: feedbackOf(copy, block),
  }
  if (block.type === 'section') v.level = sectionLevel(block)
  if (block.own) v.own = block.own
  if (copy.settings.comments[block.id]) v.comment = copy.settings.comments[block.id]
  // Ученику скрытые блоки приходят, только если они в домашнем задании, — по флагу их не показывают в основной части
  v.hidden = access.hidden(block.id)

  Object.assign(v, viewContent(block))
  if (parsed) {
    v.doc = parsed.doc
    if (role === 'student' && block.type === 'marks') {
      const used = new Set(Object.values(parsed.key))
      v.doc = { ...parsed.doc, tools: parsed.doc.tools?.filter(tool => used.has(tool)) }
    }
    v.sample = (block.content as ExerciseContent).sample
    v.instruction = (block.content as ExerciseContent).instruction
    if (role === 'teacher') v.key = parsed.key
  }
  return v
}

export function blockState(copy: Copy, block: Block, parsed: Parsed | undefined, role: Role): BlockState {
  const answers = loadAnswers(copy.id, block.id)
  const done = loadDone(copy.id, block.id)
  const started = Object.keys(answers).length > 0
  const state: BlockState = {
    answers,
    verdicts: {},
    expected: {},
    done,
    started,
    highlights: loadHighlights(copy.id, block.id),
  }
  if (!parsed || !isExercise(block.type)) return state

  const type = block.type
  const expectedFor = (v: Record<string, Verdict>) =>
    Object.fromEntries(Object.entries(v).filter(([, x]) => x !== 'ok').map(([k]) => [k, expectedValue(type, parsed.key, k)]))

  const mode = feedbackOf(copy, block)
  if (role === 'teacher') {
    // Учитель видит пустые места («не указано»): в режимах ошибок — всегда, иначе — как только упражнение начато
    state.verdicts = evaluate(type, parsed.doc, parsed.key, answers, started || done || mode !== 'off')
    state.expected = expectedFor(state.verdicts)
    state.score = score(type, parsed.doc, parsed.key, answers)
    if (done && !isUnchecked(type)) state.score.wrong = Object.values(state.verdicts).filter((v) => v !== 'ok').length
    return state
  }
  if (mode === 'off') return state
  // Ученику — только ошибки в заполненных полях; «не указано» (жёлтый) видит лишь учитель
  const errors = Object.fromEntries(Object.entries(evaluate(type, parsed.doc, parsed.key, answers, false)).filter(([, v]) => v === 'bad'))
  state.verdicts = errors
  if (mode === 'autocorrect') state.expected = expectedFor(errors)
  return state
}

export function buildState(copy: Copy, role: Role): CopyState {
  const access = copyAccess(copy)
  const { blocks, parsed } = access
  const row = getWorkbook(copy.workbook_id)
  const visible = role === 'teacher' ? blocks : blocks.filter((b) => access.canSee(b.id))
  const codes = blockNumbers(blocks)
  const state: CopyState = {
    role, copy: { id: copy.id, alias: copy.alias, color: copy.settings.color }, title: row.title, teacherName: teacherName(), siteIcon: siteIconUrl(), icon: iconUrl(row.icon_file_id),
    blocks: visible.map((b) => ({ ...viewBlock(copy, access, b, role), code: codes.get(b.id) })),
    states: Object.fromEntries(visible.map((b) => [b.id, blockState(copy, b, parsed.get(b.id), role)])),
    homework: (role === 'teacher' ? copy.settings.homework : studentHomework(copy)).map((h) => {
      if (!h.blockId) return h
      // Раздел считается по полному составу тетради: у ученика скрытые разделы в списке блоков отсутствуют
      const view = { ...h, section: access.section(h.blockId)?.title || '' }
      if (role !== 'teacher') return view
      const b = access.byId.get(h.blockId), p = parsed.get(h.blockId)
      if (!b || !p || !isExercise(b.type) || isUnchecked(b.type)) return view
      return { ...view, score: score(b.type, p.doc, p.key, loadAnswers(copy.id, b.id)) }
    }),
  }
  if (role === 'teacher') {
    state.copy.workbookId = copy.workbook_id; state.copy.linkCode = copy.link_code
    // Заметки учителя в состояние ученика не попадают вообще
    state.homeworkNotes = copy.settings.homeworkNotes; state.homeworkNote = copy.settings.homeworkNote
    state.homeworkHiddenDates = copy.settings.homeworkHiddenDates
  }
  return state
}

// ---------- домашнее задание ----------

export interface HomeworkFields { links?: unknown; due?: string | null; group?: string | null; note?: string | null; text?: string | null }

const bad = (text: string) => httpError(400, text)
function cleanDue(value: unknown) {
  if (value === null || value === undefined || value === '') return null
  if (!isDate(value)) throw bad('Некорректная дата')
  return value
}
function cleanLine(value: unknown, max: number) {
  if (value === null || value === undefined) return ''
  if (typeof value !== 'string') throw bad('Некорректный текст')
  return value.trim().slice(0, max)
}
/** Поля, которые учитель задаёт в окне ДЗ; пустые подраздел и комментарий не хранятся */
function applyFields(item: HomeworkItem, f: HomeworkFields) {
  if ('due' in f) item.due = cleanDue(f.due)
  for (const [key, max] of [['group', 80], ['note', 500]] as const) {
    if (!(key in f)) continue
    const value = cleanLine(f[key], max)
    if (value) item[key] = value; else delete item[key]
  }
  if ('text' in f && !item.blockId) {
    const text = cleanLine(f.text, 500)
    if (!text) throw bad('Напишите, что нужно сделать')
    const original = f.text as string
    const links = homeworkLinks(f.links, original)
    if (!links || (links.length && original.trim().length > 500)) throw bad('Некорректные ссылки текстового задания')
    const start = original.length - original.trimStart().length
    const trimmed = links.map(link => ({ ...link, from: Math.max(0, link.from - start), to: Math.min(text.length, link.to - start) }))
      .filter(link => link.from < link.to)
    if (trimmed.length) item.links = trimmed
    else delete item.links
    item.text = text
  }
}

/**
 * Назначить блок в ДЗ: упражнение (в любом состоянии, ответы и пометки маркером остаются при нём),
 * теорию или ссылку. Один блок можно задать несколько раз — на разные даты.
 */
export function addHomework(copy: Copy, blockId: string, fields: HomeworkFields = {}) {
  const block = copyBlocks(copy).byId.get(blockId)
  if (!block || block.type === 'section') throw bad('В ДЗ назначаются упражнения и теория, а не разделы')
  const item: HomeworkItem = { id: randomUUID(), blockId, due: null, done: false, addedAt: Date.now() }
  applyFields(item, fields)
  copy.settings.homework.push(item)
  return item
}

/** Текстовый пункт без блока тетради: «прислать скриншот», «повторить правило» */
export function addHomeworkText(copy: Copy, fields: HomeworkFields) {
  const item: HomeworkItem = { id: randomUUID(), blockId: '', due: null, done: false, addedAt: Date.now() }
  applyFields(item, { ...fields, text: fields.text ?? '' })
  copy.settings.homework.push(item)
  return item
}

export function editHomework(hw: HomeworkItem, fields: HomeworkFields) { applyFields(hw, fields) }

/** Перетаскивание: поставить задание рядом с другим (или в конец), в его дату и подраздел */
export function moveHomework(copy: Copy, hw: HomeworkItem, to: { targetId?: string | null; place?: 'before' | 'after'; due?: string | null; group?: string | null }) {
  const list = copy.settings.homework.filter((h) => h.id !== hw.id)
  applyFields(hw, { due: to.due, group: to.group })
  const at = to.targetId ? list.findIndex((h) => h.id === to.targetId) : -1
  if (to.targetId && at < 0) throw bad('Задание, рядом с которым нужно поставить, не найдено')
  list.splice(at < 0 ? list.length : to.place === 'after' ? at + 1 : at, 0, hw)
  copy.settings.homework = list
}

/** Перенести дату целиком (урок сдвинулся) или только несделанное из неё; заметка учителя едет с целой датой */
export function moveHomeworkDate(copy: Copy, from: unknown, to: unknown, undoneOnly = false) {
  const source = cleanDue(from), target = cleanDue(to)
  if (!target) throw bad('Выберите дату')
  if (source === target) return
  for (const h of copy.settings.homework) if ((h.due ?? null) === source && !(undoneOnly && h.done)) h.due = target
  if (undoneOnly) return
  const notes = copy.settings.homeworkNotes
  if (source && notes[source]) {
    notes[target] = [notes[target], notes[source]].filter(Boolean).join('\n')
    delete notes[source]
  }
  // Скрытая дата остаётся скрытой и на новом месте
  const hidden = copy.settings.homeworkHiddenDates, key = source ?? ''
  if (hidden.includes(key)) copy.settings.homeworkHiddenDates = [...new Set([...hidden.filter((d) => d !== key), target])]
}

/** Скрыть дату ДЗ от ученика целиком (или показать): учитель готовит её заранее. Пустая дата — раздел «Без даты» */
export function setHomeworkDateHidden(copy: Copy, due: unknown, hidden: boolean) {
  const key = cleanDue(due) ?? ''
  const rest = copy.settings.homeworkHiddenDates.filter((d) => d !== key)
  copy.settings.homeworkHiddenDates = hidden ? [...rest, key] : rest
}

/** Перетаскивание подраздела внутри даты: поставить его целиком перед другим подразделом или после него */
export function moveHomeworkGroup(copy: Copy, due: unknown, group: unknown, target: unknown, place: 'before' | 'after' = 'before') {
  const date = cleanDue(due)
  if (typeof group !== 'string' || typeof target !== 'string') throw bad('Подраздел не найден')
  const access = copyAccess(copy)
  const title = (h: HomeworkItem) => groupTitle({ ...h, section: access.section(h.blockId)?.title })
  const items = copy.settings.homework.filter((h) => (h.due ?? null) === date)
  const order = [...new Set(items.map(title))]
  if (!order.includes(group) || !order.includes(target)) throw bad('Подраздел не найден')
  if (group === target) return
  const next = order.filter((t) => t !== group)
  next.splice(next.indexOf(target) + (place === 'after' ? 1 : 0), 0, group)
  // Задания даты остаются на своих местах в общем списке, меняется только их порядок между собой
  const sorted = next.flatMap((t) => items.filter((h) => title(h) === t))
  let i = 0
  copy.settings.homework = copy.settings.homework.map((h) => ((h.due ?? null) === date ? sorted[i++]! : h))
}

export function setHomeworkDateNote(copy: Copy, due: unknown, text: unknown) {
  const date = cleanDue(due)
  if (!date) throw bad('Некорректная дата')
  const value = cleanLine(text, 4000)
  if (value) copy.settings.homeworkNotes[date] = value; else delete copy.settings.homeworkNotes[date]
}

export function setHomeworkNote(copy: Copy, text: unknown) { copy.settings.homeworkNote = cleanLine(text, 8000) }

/** «Сделано»: пометка для себя, ни на что больше не влияет. Ученик не может пометить задание из скрытой от него даты */
export function setHomeworkDone(copy: Copy, hwId: string, done: boolean, role: Role = 'teacher') {
  const hw = (role === 'teacher' ? copy.settings.homework : studentHomework(copy)).find((h) => h.id === hwId)
  if (!hw) return false
  hw.done = done
  saveSettings(copy)
  return true
}

// ---------- согласование копии с правками ----------

const DATA_TABLES = ['answers', 'block_progress', 'highlights'] as const
export const COPY_CHANGED = 'Тетрадь ученика уже изменена. Обновите страницу, чтобы увидеть её текущий вид'

/** Блоки, в которые уже внесены данные ученика: ответы, «Готово», пометки маркером, комментарий учителя */
export function blocksWithData(copy: Copy): Set<string> {
  const ids = new Set(Object.keys(copy.settings.comments))
  for (const table of DATA_TABLES) {
    const empty = table === 'highlights' ? " AND words_json NOT IN ('{}', '[]')" : ''
    for (const { block_id } of useDb().prepare(`SELECT DISTINCT block_id FROM ${table} WHERE copy_id = ?${empty}`).all(copy.id) as { block_id: string }[]) ids.add(block_id)
  }
  return ids
}

/** Всё, что привязано к блоку в копии, переезжает на другой блок */
function moveData(copy: Copy, from: string, to: string) {
  for (const table of DATA_TABLES) useDb().prepare(`UPDATE ${table} SET block_id = ? WHERE copy_id = ? AND block_id = ?`).run(to, copy.id, from)
  for (const map of [copy.settings.comments, copy.settings.feedback] as Record<string, unknown>[]) {
    if (!(from in map)) continue
    map[to] = map[from]
    delete map[from]
  }
  for (const h of copy.settings.homework) if (h.blockId === from) h.blockId = to
}

/** Начать упражнение заново: ответы и ход выполнения стираются, пометки маркером остаются */
export function resetBlock(copy: Copy, blockId: string) {
  for (const table of ['answers', 'block_progress']) useDb().prepare(`DELETE FROM ${table} WHERE copy_id = ? AND block_id = ?`).run(copy.id, blockId)
}

function dropData(copy: Copy, blockId: string) {
  for (const table of DATA_TABLES) useDb().prepare(`DELETE FROM ${table} WHERE copy_id = ? AND block_id = ?`).run(copy.id, blockId)
}

/**
 * Единое правило изменения состава копии — и при сохранении мастер-тетради, и при правке самой копии.
 * previous и next — полный состав копии до и после.
 *   Блок с данными ученика, содержимое которого изменилось или который удалён, остаётся в копии
 *   прежней версией «С»: данные, комментарий, режим проверки и задания ДЗ переезжают на неё.
 *   Новая версия такого блока скрывается от ученика, как и новые блоки мастер-тетради (hideNew).
 *   Удалённая прежняя версия «С» удаляется вместе со своими данными.
 * Вызывается внутри транзакции сохранения.
 */
function reconcileCopy(copy: Copy, previous: CopyBlock[], next: CopyBlock[], hideNew: boolean) {
  const s = copy.settings, data = blocksWithData(copy)
  const nextById = new Map(next.map((b) => [b.id, b])), known = new Set(previous.map((b) => b.id))
  const list = [...next], hidden = new Set(s.hidden), frozenOf = new Map<string, string>()
  previous.forEach((p, i) => {
    const n = nextById.get(p.id)
    if (p.own?.kind === 'old') {
      if (!n) dropData(copy, p.id)
      return
    }
    if (p.type === 'section' || !data.has(p.id) || (n && sameContent(p, n))) return
    const frozen: CopyBlock = { id: randomUUID(), type: p.type, title: p.title, content: p.content, own: { kind: 'old', n: nextOwnNumber(list, 'old'), of: p.id } }
    moveData(copy, p.id, frozen.id)
    if (hidden.has(p.id)) hidden.add(frozen.id)
    if (n) hidden.add(p.id)
    // Прежняя версия встаёт сразу за новой, а если блок удалён — на его прежнее место
    let at = -1
    for (let j = i; at < 0 && j >= 0; j--) {
      const id = previous[j]!.id
      at = list.findIndex((b) => b.id === (frozenOf.get(id) ?? id))
    }
    list.splice(at + 1, 0, frozen)
    frozenOf.set(p.id, frozen.id)
  })
  if (hideNew) for (const b of next) if (!known.has(b.id) && b.type !== 'section') hidden.add(b.id)
  const ids = new Set(list.map((b) => b.id))
  const kept = <T>(map: Record<string, T>) => Object.fromEntries(Object.entries(map).filter(([id]) => ids.has(id)))
  s.blocks = anchorsFrom(list)
  s.hidden = [...hidden].filter((id) => ids.has(id))
  s.feedback = kept(s.feedback)
  s.comments = kept(s.comments)
  s.homework = s.homework.filter((h) => !h.blockId || ids.has(h.blockId))
  // Копию могли сохранить в другом запросе — тогда ничего не пишется (транзакция сохранения откатывается)
  const saved = useDb().prepare('UPDATE copies SET settings_json = ?, version = version + 1 WHERE id = ? AND version = ?').run(JSON.stringify(s), copy.id, copy.version)
  if (!saved.changes) throw httpError(409, COPY_CHANGED)
  copy.version++
}

/** Мастер-тетрадь сохранена с новым составом: копия получает новые блоки скрытыми и сохраняет затронутые */
export function masterChanged(copy: Copy, previousMaster: Block[], nextMaster: Block[]) {
  const previous = materialize(previousMaster, copy.settings.blocks)
  const surviving = new Set(nextMaster.map((b) => b.id)), removed = new Set(previousMaster.filter((b) => !surviving.has(b.id)).map((b) => b.id))
  // Собственный блок, стоявший за удалённым мастер-блоком, встаёт за ближайшим уцелевшим предшественником
  const own = copy.settings.blocks.map((o) => {
    if (o.after === null || !removed.has(o.after)) return o
    let i = previous.findIndex((b) => b.id === o.after)
    while (i >= 0 && removed.has(previous[i]!.id)) i--
    return i >= 0 ? { ...o, after: previous[i]!.id } : o
  })
  reconcileCopy(copy, previous, materialize(nextMaster, own), true)
}

/**
 * Сохранение состава копии из редактора копии: присланный полный список блоков.
 * Мастер-блоки и прежние версии «С» менять нельзя (берутся сохранённые), «С» можно только удалить.
 * Если канонический вид не изменился, ничего не записывается. Возвращает, было ли что сохранять.
 */
export function saveCopyBlocks(copy: Copy, raw: unknown): boolean {
  const master = getBlocks(getWorkbook(copy.workbook_id))
  const previous = materialize(master, copy.settings.blocks), stored = new Map(previous.map((b) => [b.id, b]))
  const numbers = new Set<string>()
  const next = badBlocks(() => normalizeCopyBlocks(raw, master)).map((b) => {
    if (!b.own) return b
    const p = stored.get(b.id)
    if (!p && b.own.kind !== 'personal') throw bad('Неверный собственный блок')
    const block = p?.own?.kind === 'old' ? p : secureBlock(p ? { ...b, own: p.own } : b)
    const tag = `${block.own!.kind}${block.own!.n}`
    if (numbers.has(tag)) throw bad('Повторяющийся номер собственного блока')
    numbers.add(tag)
    return block
  })
  if (canonical(anchorsFrom(next)) === canonical(copy.settings.blocks)) return false
  transaction(useDb(), () => reconcileCopy(copy, previous, next, false))
  return true
}

/** Состав копии для редактора копии */
export function copyDoc(copy: Copy) {
  const row = getWorkbook(copy.workbook_id)
  return { id: copy.id, alias: copy.alias, workbookId: row.id, title: row.title, version: copy.version, blocks: copyBlocks(copy).blocks, withData: [...blocksWithData(copy)] }
}

/** Комментарий учителя к заданию; пустой текст убирает комментарий */
export function setComment(copy: Copy, blockId: string, text: unknown) {
  const value = cleanLine(text, 2000)
  if (value) copy.settings.comments[blockId] = value; else delete copy.settings.comments[blockId]
}

/** Упражнение закрыто, только когда учитель засчитал его. Пометка «Сделано» в ДЗ ничего не закрывает */
export function isLocked(copy: Copy, blockId: string) {
  return loadDone(copy.id, blockId)
}

/** Ошибка присланного ответа или undefined, если ответ можно сохранить */
export function validateAnswer(copy: Copy, role: Role, blockId: string, key: string, value: unknown): string | undefined {
  const access = copyAccess(copy)
  const block = access.byId.get(blockId)
  const p = access.parsed.get(blockId)
  if (!block || !p || !isExercise(block.type)) return 'Упражнение не найдено'
  if (role === 'student' && !access.canSee(blockId)) return 'Упражнение скрыто'
  if (isLocked(copy, blockId)) return 'Упражнение засчитано. Чтобы изменить ответы, учитель снимает «Готово»'
  if (!p.doc.keys.includes(key)) return 'Неизвестный элемент'
  if (value !== null && !isValidAnswer(block.type, value)) return 'Неверный ответ'
  if (block.type === 'stress' && typeof value === 'number') {
    const word = p.doc.tokens.find(t => t.k === 'word' && t.key === key)
    if (word?.k !== 'word' || !vowel(word.text[value] ?? '')) return 'Выберите гласную в слове'
  }
  return undefined
}

/** Сводка ученика для учителя: «Готово» среди доступных ему упражнений и несделанное ДЗ */
export function studentSummary(copy: Copy, lastActiveAt: number | null = copy.last_active_at): StudentSummary {
  const access = copyAccess(copy)
  const exercises = access.blocks.filter((b) => isExercise(b.type) && access.canSee(b.id))
  const doneIds = new Set((useDb().prepare('SELECT block_id FROM block_progress WHERE copy_id = ? AND done = 1').all(copy.id) as { block_id: string }[]).map((r) => r.block_id))
  const done = exercises.filter((b) => doneIds.has(b.id)).length
  return { id: copy.id, color: copy.settings.color, done, total: exercises.length, progress: exercises.length ? Math.round(done / exercises.length * 100) : 0, homeworkPending: homeworkPending(studentHomework(copy), localDate()), lastActiveAt }
}
