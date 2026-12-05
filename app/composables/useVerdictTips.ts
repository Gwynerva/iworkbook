// Попап проверки у поля ответа — одна логика для всех типов упражнений:
// мышь — по наведению, клавиатура — по фокусу, касание — по нажатию на поле, которое уже нельзя менять.
// Поля с попапом рисует <VerdictAnchor>: он берёт эту логику через inject.
import type { InjectionKey } from 'vue'
import type { Verdict } from '#shared/exercise'

export interface VerdictTips {
  tipKey: Ref<string | null>
  tipEnter: (e: PointerEvent, key: string) => void
  tipLeave: (e: PointerEvent, key: string) => void
  tipTap: (e: PointerEvent, key: string) => void
  tipFocus: (key: string, on: boolean) => void
  verdict: (key: string) => Verdict | undefined
  /** Правильный ответ для попапа */
  expected: (key: string) => string | undefined
}
export const VERDICT_TIPS: InjectionKey<VerdictTips> = Symbol('verdictTips')

export function useVerdictTips(options: { verdict: (key: string) => Verdict | undefined; expected: (key: string) => string | undefined; canAnswer: (key: string) => boolean }) {
  const tipKey = ref<string | null>(null)
  const has = (key: string) => !!options.verdict(key)

  function show(key: string, on: boolean) {
    if (on && has(key)) tipKey.value = key
    else if (!on && tipKey.value === key) tipKey.value = null
  }
  function tipEnter(e: PointerEvent, key: string) { if (e.pointerType === 'mouse') show(key, true) }
  function tipLeave(e: PointerEvent, key: string) { if (e.pointerType === 'mouse') show(key, false) }
  function tipTap(e: PointerEvent, key: string) {
    if (e.pointerType === 'mouse' || options.canAnswer(key) || !has(key)) return
    tipKey.value = tipKey.value === key ? null : key
  }
  function tipFocus(key: string, on: boolean) { show(key, on) }

  const tips: VerdictTips = { tipKey, tipEnter, tipLeave, tipTap, tipFocus, verdict: options.verdict, expected: options.expected }
  provide(VERDICT_TIPS, tips)
  return tips
}
