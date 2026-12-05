import { afterEach, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useRoom, TYPING_DELAY } from '../../app/composables/useRoom'

const cleanup: (() => void)[] = []
afterEach(() => { cleanup.splice(0).forEach(fn => fn()); vi.useRealTimers(); vi.unstubAllGlobals() })
it('samples presence every two seconds, sends actions immediately, samples fresh on reconnect', () => {
  vi.useFakeTimers()
  const sockets: Socket[] = []
  class Socket {
    static OPEN = 1
    readyState = 1
    onopen?: () => void
    onclose?: (e: { code: number }) => void
    sent: any[] = []
    constructor() { sockets.push(this) }
    send(data: string) { this.sent.push(JSON.parse(data)) }
    close() { this.readyState = 3 }
  }
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('onMounted', (fn: () => void) => fn())
  vi.stubGlobal('onBeforeUnmount', (fn: () => void) => cleanup.push(fn))
  vi.stubGlobal('WebSocket', Socket)
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' })
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible', hasFocus: () => true }))
  const room = useRoom({ code: 'test' })
  let id = 'one'
  const sample = vi.fn(() => ({ viewport: { blocks: [{ blockId: id, rev: 1, scope: 'main' as const, progress: .5 }] } }))
  room.samplePulse(sample)
  sockets[0]!.onopen!()
  expect(sample).toHaveBeenCalledOnce()
  id = 'two'
  vi.advanceTimersByTime(1999)
  expect(sample).toHaveBeenCalledOnce()
  room.send({ t: 'answer', blockId: 'one', key: '0', value: 'а' })
  room.send({ t: 'done', blockId: 'one', done: true })
  expect(sockets[0]!.sent.map(m => m.t)).toEqual(['pulse', 'answer', 'done'])
  vi.advanceTimersByTime(1)
  expect(sockets[0]!.sent.at(-1).viewport.blocks[0].blockId).toBe('two')
  sockets[0]!.close()
  sockets[0]!.onclose!({ code: 1006 })
  room.send({t:'answer',blockId:'one',key:'0',value:'б'})
  room.send({t:'answer',blockId:'one',key:'0',value:'в'})
  id = 'three'
  vi.advanceTimersByTime(500)
  sockets[1]!.onopen!()
  expect(sockets[1]!.sent[0]).toEqual({t:'answer',blockId:'one',key:'0',value:'в'})
  expect(sockets[1]!.sent[1].viewport.blocks[0].blockId).toBe('three')
})

it('быстрый ввод отправляется после паузы одним сообщением, устаревшее эхо не откатывает напечатанное', () => {
  vi.useFakeTimers()
  const sockets: any[] = []
  class Socket { static OPEN = 1; readyState = 1; onopen?: () => void; onmessage?: (e: { data: string }) => void; sent: any[] = []; constructor() { sockets.push(this) } send(data: string) { this.sent.push(JSON.parse(data)) } close() { this.readyState = 3 } }
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('onMounted', (fn: () => void) => fn())
  vi.stubGlobal('onBeforeUnmount', (fn: () => void) => cleanup.push(fn))
  vi.stubGlobal('WebSocket', Socket)
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' })
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible', hasFocus: () => true }))
  const room = useRoom({ code: 'test' })
  sockets[0].onopen()
  const block = (answers: Record<string, unknown>, done = false) => ({ answers, verdicts: {}, expected: {}, done, started: true, highlights: [] })
  const push = (answers: Record<string, unknown>, done = false) => sockets[0].onmessage({ data: JSON.stringify({ t: 'state', state: { role: 'student', copy: { id: 'c', alias: 'А' }, title: '', blocks: [{ id: 'b', type: 'gaps', rev: 1, title: '', feedback: 'off' }], states: { b: block(answers, done) }, homework: [] } }) })
  const answers = () => sockets[0].sent.filter((m: any) => m.t === 'answer')
  push({})
  for (const v of ['о', 'оо', 'ооо']) { room.answer('b', 'g0', v); vi.advanceTimersByTime(150) }
  expect(answers()).toEqual([])
  push({ g0: 'о' })
  expect(room.state.value?.states.b?.answers.g0).toBe('ооо')
  vi.advanceTimersByTime(TYPING_DELAY)
  expect(answers()).toEqual([{ t: 'answer', blockId: 'b', key: 'g0', value: 'ооо' }])
  push({ g0: 'оо' })
  expect(room.state.value?.states.b?.answers.g0).toBe('ооо')
  push({ g0: 'ооо' })
  push({ g0: 'а' })
  expect(room.state.value?.states.b?.answers.g0).toBe('а')
  room.answer('b', 'g0', 'б')
  cleanup.splice(0).forEach(fn => fn())
  expect(answers().at(-1)).toEqual({ t: 'answer', blockId: 'b', key: 'g0', value: 'б' })
})

it('щелчки отправляются сразу, а маркер и свободный ответ тоже защищены от устаревшего эха', () => {
  vi.useFakeTimers()
  const sockets: any[] = []
  class Socket { static OPEN = 1; readyState = 1; onopen?: () => void; onmessage?: (e: { data: string }) => void; sent: any[] = []; constructor() { sockets.push(this) } send(data: string) { this.sent.push(JSON.parse(data)) } close() { this.readyState = 3 } }
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('onMounted', (fn: () => void) => fn())
  vi.stubGlobal('onBeforeUnmount', (fn: () => void) => cleanup.push(fn))
  vi.stubGlobal('WebSocket', Socket)
  vi.stubGlobal('location', { protocol: 'http:', host: 'localhost' })
  vi.stubGlobal('document', Object.assign(new EventTarget(), { visibilityState: 'visible', hasFocus: () => true }))
  const room = useRoom({ code: 'test' })
  sockets[0].onopen()
  const st = (b: Record<string, unknown>, e: Record<string, unknown>, highlights: unknown[] = []) => ({ role: 'student', copy: { id: 'c', alias: 'А' }, title: '', homework: [],
    blocks: [{ id: 'b', type: 'punctuation', rev: 1, title: '', feedback: 'off' }, { id: 'e', type: 'essay', rev: 1, title: '', feedback: 'off' }],
    states: { b: { answers: b, verdicts: {}, expected: {}, done: false, started: true, highlights }, e: { answers: e, verdicts: {}, expected: {}, done: false, started: true, highlights: [] } } })
  const push = (...a: Parameters<typeof st>) => sockets[0].onmessage({ data: JSON.stringify({ t: 'state', state: st(...a) }) })
  const sent = (t: string) => sockets[0].sent.filter((m: any) => m.t === t)
  push({}, {})
  // Запятая: поставить и сразу убрать — оба щелчка уходят без задержки, эхо первого не возвращает запятую
  room.answer('b', 's0', ',')
  room.answer('b', 's0', null)
  expect(sent('answer').map((m: any) => m.value)).toEqual([',', null])
  push({ s0: ',' }, {})
  expect(room.state.value?.states.b?.answers.s0).toBeUndefined()
  push({}, {})
  // Свободный ответ: пауза в наборе, затем одна отправка
  for (const v of ['Т', 'Те', 'Тек', 'Текст']) { room.answer('e', 'a', v); vi.advanceTimersByTime(100) }
  expect(sent('answer')).toHaveLength(2)
  push({}, { a: 'Те' })
  expect(room.state.value?.states.e?.answers.a).toBe('Текст')
  vi.advanceTimersByTime(TYPING_DELAY)
  expect(sent('answer').at(-1)).toEqual({ t: 'answer', blockId: 'e', key: 'a', value: 'Текст' })
  // Маркер: два быстрых выделения, эхо первого не стирает второе
  room.highlight('b', 0, 3, 'yellow')
  room.highlight('b', 5, 6, 'blue')
  expect(sent('highlight')).toEqual([{ t: 'highlight', blockId: 'b', from: 0, to: 3, color: 'yellow' }, { t: 'highlight', blockId: 'b', from: 5, to: 6, color: 'blue' }])
  push({}, { a: 'Текст' }, [[0, 3, 'yellow']])
  expect(room.state.value?.states.b?.highlights).toEqual([[0, 3, 'yellow'], [5, 6, 'blue']])
  push({}, { a: 'Текст' }, [[0, 3, 'yellow'], [5, 6, 'blue']])
  push({}, { a: 'Текст' }, [])
  expect(room.state.value?.states.b?.highlights).toEqual([])
  // «Заново»: ответы стираются сразу, неотправленный ввод не уходит, эхо прежнего состояния не возвращает ответы
  room.answer('e', 'a', 'Черновик')
  room.reset('e')
  vi.advanceTimersByTime(TYPING_DELAY)
  expect(sent('reset')).toEqual([{ t: 'reset', blockId: 'e' }])
  expect(sent('answer').at(-1)).toEqual({ t: 'answer', blockId: 'e', key: 'a', value: 'Текст' })
  expect(room.state.value?.states.e).toMatchObject({ answers: {}, started: false })
})
