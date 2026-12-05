import type { ComputedRef, InjectionKey } from 'vue'
import { exerciseFields } from '#shared/annotations'
import type { Doc } from '#shared/exercise'

type Field = ReturnType<typeof exerciseFields>[number]
const fieldIndex: InjectionKey<ComputedRef<Map<string, Field>>> = Symbol('exerciseFields')

export function provideExerciseFields(doc: () => Doc) {
  provide(fieldIndex, computed(() => new Map(exerciseFields(doc()).map(field => [field.id, field]))))
}

export function useExerciseField(doc: () => Doc, id: () => string) {
  const index = inject(fieldIndex, null)
  return computed(() => index ? index.value.get(id()) : exerciseFields(doc()).find(field => field.id === id()))
}
