/** Правка части объекта v-model: модель заменяется новым объектом с изменёнными полями */
export function usePatch<T extends object>(model: Ref<T>) {
  return (part: Partial<T>) => { model.value = { ...model.value, ...part } }
}
