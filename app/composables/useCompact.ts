/**
 * Компактный вид блоков: свёрнутый блок — одна строка с номером, названием и типом.
 * Что свёрнуто, запоминается в этом браузере отдельно для каждой тетради. Хранится общее правило
 * («все свёрнуты» или «все развёрнуты») и блоки-исключения из него, поэтому новые блоки сразу
 * следуют правилу. Пока ничего не сохранено, правило берётся из byDefault.
 */
export function useCompact(storageKey: () => string, byDefault: () => boolean) {
  const all = ref(false)
  const except = ref<string[]>([])

  watch(
    storageKey,
    (key) => {
      all.value = byDefault()
      except.value = []
      try {
        const saved = JSON.parse(localStorage.getItem(`compact:${key}`) ?? 'null')
        if (saved && typeof saved.all === 'boolean' && Array.isArray(saved.except)) {
          all.value = saved.all
          except.value = saved.except
        }
      } catch {}
    },
    { immediate: true },
  )
  function save() {
    try {
      localStorage.setItem(`compact:${storageKey()}`, JSON.stringify({ all: all.value, except: except.value }))
    } catch {}
  }

  function isCompact(id: string) {
    return except.value.includes(id) ? !all.value : all.value
  }
  function toggle(id: string) {
    except.value = except.value.includes(id) ? except.value.filter((x) => x !== id) : [...except.value, id]
    save()
  }
  /** Развернуть блок, если он свёрнут: к нему перешли из оглавления, поиска или вслед за собеседником */
  function open(id: string) {
    if (isCompact(id)) toggle(id)
  }
  function setAll(compact: boolean) {
    all.value = compact
    except.value = []
    save()
  }

  return { isCompact, toggle, open, setAll, all: readonly(all) }
}
