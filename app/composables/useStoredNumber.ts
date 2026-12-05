/** Число, запомненное в этом браузере (например, масштаб тетради). До монтирования — значение по умолчанию */
export function useStoredNumber(key: string, byDefault: number) {
  const value = ref(byDefault)
  onMounted(() => {
    try { value.value = Number(localStorage.getItem(key)) || byDefault } catch {}
    watch(value, (v) => { try { localStorage.setItem(key, String(v)) } catch {} })
  })
  return value
}
