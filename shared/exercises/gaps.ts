// «Вставить букву»: уд/а/рить — между слешами правильная буква, ученик печатает её сам.
// Несколько вариантов — уд/а/о/рить — ученик выбирает из них; правильный записан первым.
import { Builder, defineExercise, normalizeLetter, protectSlashes, restoreSlashes, shuffled, splitSlashes, variantsCheck, type ExerciseKey } from './model'

export const gaps = defineExercise({
  label: 'Пропуски',
  defaultTitle: 'Вставьте пропущенные буквы',
  parse({ text }) {
    const b = new Builder()
    const key: ExerciseKey = {}
    const errors: string[] = []
    b.text(protectSlashes(text), (run) => {
      for (const part of splitSlashes(run)) {
        if ('text' in part) {
          b.push({ k: 'text', text: restoreSlashes(part.text) })
          continue
        }
        const alts = [...new Set(part.variants.map((v) => restoreSlashes(v).trim()).filter(Boolean))]
        if (!alts.length) {
          errors.push('Пустая вставка «//»: укажите букву между слешами, например уд/а/рить')
          continue
        }
        const k = `g${b.keys.length}`
        key[k] = [normalizeLetter(alts[0]!)]
        b.item({ k: 'gap', key: k, size: Math.max(...alts.map((a) => a.length)), ...(alts.length > 1 ? { options: shuffled(alts, run + k) } : {}) })
      }
    })
    return { doc: b.doc(), key, errors }
  },
  validAnswer: (value) => typeof value === 'string' && value.length > 0 && value.length <= 20,
  ...variantsCheck(normalizeLetter),
  typing: true,
})
