import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import { listenForScrollIntent } from '../utils/scrollIntent'
import type { VisibleBlock } from '#shared/types'

/** Opt-in, teacher-local following. User scroll input cancels even while a jump is in flight. */
export function useStudentObservation(options: {
  surface: Ref<HTMLElement | undefined>
  target: () => VisibleBlock | undefined
  ready: () => boolean
  apply: (target: VisibleBlock, current: () => boolean) => Promise<boolean>
}) {
  const observing = ref(false)
  const waiting = computed(() => observing.value && (!options.target() || !options.ready()))
  let generation = 0
  let running = false
  let lastApplied = ''
  function stop() { observing.value = false; generation++; lastApplied = '' }
  async function sync() {
    if (running || !observing.value || !options.ready()) return
    running = true
    const session = generation
    try {
      // Coalesce updates received during a jump, always applying the most recent position.
      while (observing.value && generation === session && options.ready()) {
        const target = options.target()
        if (!target) break
        const signature = JSON.stringify(target)
        if (signature === lastApplied) break
        lastApplied = signature
        const ok = await options.apply(target, () => observing.value && generation === session)
        if (!ok) { lastApplied = ''; break }
      }
    } finally {
      running = false
      if (observing.value && generation !== session) void sync()
    }
  }
  function start() { observing.value = true; generation++; lastApplied = ''; void sync() }
  watch(() => [JSON.stringify(options.target()), options.ready()], () => {
    if (!options.target() || !options.ready()) lastApplied = ''
    void sync()
  }, { flush: 'post' })
  watch(options.surface, (surface, _, onCleanup) => {
    if (surface) onCleanup(listenForScrollIntent(surface, stop))
  }, { flush: 'post', immediate: true })
  onScopeDispose(stop)
  return { observing, waiting, start, stop, toggle: () => observing.value ? stop() : start() }
}
