import { describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref, shallowRef } from 'vue'
import { listenForScrollIntent } from '../../app/utils/scrollIntent'
import { useStudentObservation } from '../../app/composables/useStudentObservation'
import type { VisibleBlock } from '../../shared/types'

function scrollSurface() {
  const surface = Object.assign(new EventTarget(), {
    ownerDocument: new EventTarget(),
    clientLeft: 0, clientWidth: 380, clientHeight: 600, scrollHeight: 2000,
    getBoundingClientRect: () => ({ left: 0, right: 400, top: 100, bottom: 700 }),
  }) as unknown as HTMLElement
  const emit = (type: string, data: object = {}, document = false) => {
    const event = new Event(type, { cancelable: true })
    Object.assign(event, data)
    ;(document ? surface.ownerDocument : surface).dispatchEvent(event)
  }
  return { surface, emit }
}

describe('намеренная прокрутка при наблюдении', () => {
  it('не отменяет наблюдение при программном scroll или масштабировании жестом', () => {
    const { surface, emit } = scrollSurface()
    const cancel = vi.fn()
    const dispose = listenForScrollIntent(surface, cancel)
    emit('scroll')
    emit('wheel', { deltaY: 200, ctrlKey: true })
    emit('wheel', { deltaY: 0, deltaX: 0 })
    expect(cancel).not.toHaveBeenCalled()
    emit('wheel', { deltaY: 20 })
    expect(cancel).toHaveBeenCalledOnce()
    dispose()
    emit('wheel', { deltaY: 20 })
    expect(cancel).toHaveBeenCalledOnce()
  })
  it('отменяет при клавишах прокрутки, даже когда фокус остался в шапке', () => {
    const { surface, emit } = scrollSurface()
    const cancel = vi.fn()
    const dispose = listenForScrollIntent(surface, cancel)
    emit('keydown', { key: 'PageDown' }, true)
    emit('keydown', { key: 'ArrowDown' }, true)
    emit('keydown', { key: 'End' }, true)
    emit('keydown', { key: 'Escape' }, true)
    expect(cancel).toHaveBeenCalledTimes(3)
    dispose()
    emit('keydown', { key: 'PageUp' }, true)
    expect(cancel).toHaveBeenCalledTimes(3)
  })
  it('не принимает редактирование ответа и нажатие пробела на кнопке за прокрутку', () => {
    const { surface } = scrollSurface()
    const cancel = vi.fn()
    const dispose = listenForScrollIntent(surface, cancel)
    for (const selector of ['input', 'textarea', 'select', '[contenteditable]', 'button']) {
      const event = new Event('keydown')
      Object.assign(event, { key: ' ' })
      Object.defineProperty(event, 'target', { value: { closest: (query: string) => query.includes(selector) ? {} : null } })
      surface.ownerDocument.dispatchEvent(event)
    }
    expect(cancel).not.toHaveBeenCalled()
    dispose()
  })
  it('отменяет по перетаскиванию пальцем, но не по касанию', () => {
    const { surface, emit } = scrollSurface()
    const cancel = vi.fn()
    listenForScrollIntent(surface, cancel)
    const start = { button: 0, pointerType: 'touch', pointerId: 1, clientX: 150, clientY: 200 }
    emit('pointerdown', start)
    emit('pointermove', { pointerId: 1, clientX: 151, clientY: 202 })
    emit('pointerup')
    expect(cancel).not.toHaveBeenCalled()
    emit('pointerdown', start)
    emit('pointermove', { pointerId: 1, clientX: 150, clientY: 220 })
    expect(cancel).toHaveBeenCalledOnce()
    emit('pointerdown', start)
    emit('pointercancel') // Browser takes over a native touch scroll.
    expect(cancel).toHaveBeenCalledTimes(2)
  })
  it('учитывает полосу прокрутки и автопрокрутку средней кнопкой', () => {
    const { surface, emit } = scrollSurface()
    const cancel = vi.fn()
    listenForScrollIntent(surface, cancel)
    emit('pointerdown', { button: 0, clientX: 200, clientY: 300 })
    expect(cancel).not.toHaveBeenCalled()
    emit('pointerdown', { button: 0, clientX: 390, clientY: 300 })
    emit('pointerdown', { button: 1, clientX: 200, clientY: 300 })
    expect(cancel).toHaveBeenCalledTimes(2)
  })
})

const at = (id: string): VisibleBlock => ({ blockId: id, rev: 1, scope: 'main', progress: .5 })
function setup(apply = vi.fn(async (_target: VisibleBlock, current: () => boolean) => current())) {
  const { surface, emit } = scrollSurface()
  const target = ref<VisibleBlock | undefined>(at('one'))
  const ready = ref(true)
  const scope = effectScope()
  const observation = scope.run(() => useStudentObservation({
    surface: shallowRef(surface), target: () => target.value, ready: () => ready.value, apply,
  }))!
  return { ...observation, target, ready, apply, emit, dispose: () => scope.stop() }
}
const settled = async () => { await nextTick(); await nextTick(); await nextTick() }

describe('непрерывное наблюдение за учеником', () => {
  it('включается явно и следует новым позициям, после ручной прокрутки перестаёт', async () => {
    const f = setup()
    await settled()
    expect(f.apply).not.toHaveBeenCalled()
    f.start()
    await settled()
    expect(f.apply.mock.calls[0]?.[0].blockId).toBe('one')
    f.target.value = at('two')
    await settled()
    expect(f.apply.mock.calls[1]?.[0].blockId).toBe('two')
    f.emit('scroll')
    expect(f.observing.value).toBe(true)
    f.emit('wheel', { deltaY: 30 })
    f.target.value = at('three')
    await settled()
    expect(f.observing.value).toBe(false)
    expect(f.apply).toHaveBeenCalledTimes(2)
    f.dispose()
  })
  it('ждёт подключения и возвращается к последней позиции после восстановления', async () => {
    const f = setup()
    f.start()
    await settled()
    f.target.value = undefined
    await settled()
    expect(f.waiting.value).toBe(true)
    expect(f.observing.value).toBe(true)
    f.target.value = at('one')
    await settled()
    expect(f.waiting.value).toBe(false)
    expect(f.apply).toHaveBeenCalledTimes(2)
    f.ready.value = false
    f.target.value = at('two')
    await settled()
    expect(f.apply).toHaveBeenCalledTimes(2)
    f.ready.value = true
    await settled()
    expect(f.apply.mock.calls.at(-1)?.[0].blockId).toBe('two')
    f.dispose()
  })
  it('отмена во время раскрытия раздела запрещает отложенный переход', async () => {
    let finish!: () => void
    let current!: () => boolean
    const apply = vi.fn((_target: VisibleBlock, isCurrent: () => boolean) => {
      current = isCurrent
      return new Promise<boolean>((resolve) => { finish = () => resolve(isCurrent()) })
    })
    const f = setup(apply)
    f.start()
    expect(current()).toBe(true)
    f.emit('keydown', { key: 'PageDown' }, true)
    expect(current()).toBe(false)
    finish()
    await settled()
    expect(f.apply).toHaveBeenCalledOnce()
    f.dispose()
  })
  it('объединяет частые обновления во время перехода и очищается при выходе', async () => {
    let finish!: () => void
    const apply = vi.fn((_target: VisibleBlock, current: () => boolean) => new Promise<boolean>((resolve) => { finish = () => resolve(current()) }))
    const f = setup(apply)
    f.start()
    f.target.value = at('two')
    await settled()
    f.target.value = at('three')
    await settled()
    finish()
    await settled()
    expect(f.apply.mock.calls.map(([p]) => p.blockId)).toEqual(['one', 'three'])
    f.dispose()
    finish()
    await settled()
    expect(f.observing.value).toBe(false)
  })
})
