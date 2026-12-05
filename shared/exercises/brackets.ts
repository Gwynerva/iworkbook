// «Раскрыть скобки»: /пол-яблока/ /пол+часа/ /не был/ — между слешами часть в скобках и остаток;
// между ними: «-» дефис, «+» слитно, пробел раздельно
import { Builder, defineExercise, protectSlashes, restoreSlashes, type ExerciseKey } from './model'

export type JoinMode = 'join' | 'space' | 'hyphen'
export const JOIN_LABELS: Record<JoinMode, string> = { join: 'слитно', space: 'раздельно', hyphen: 'через дефис' }

export const brackets = defineExercise({
  label: 'Скобки',
  defaultTitle: 'Раскройте скобки',
  parse({ text }) {
    const src = protectSlashes(text)
    const b = new Builder()
    const key: ExerciseKey = {}
    let pos = 0
    let open = src.indexOf('/')
    while (open >= 0) {
      const close = src.indexOf('/', open + 1)
      if (close < 0) break
      const m = src.slice(open + 1, close).match(/^([^\s+-]\S*?)([+\- ])(\S+)$/)
      // Слеши, между которыми нет двух частей со знаком, — обычный текст; второй может открывать следующую пару
      if (!m) {
        open = close
        continue
      }
      b.text(restoreSlashes(src.slice(pos, open)))
      const k = `b${b.keys.length}`
      key[k] = m[2] === '+' ? 'join' : m[2] === '-' ? 'hyphen' : 'space'
      b.item({ k: 'bracket', key: k, parts: [restoreSlashes(m[1]!), restoreSlashes(m[3]!)] })
      pos = close + 1
      open = src.indexOf('/', pos)
    }
    b.text(restoreSlashes(src.slice(pos)))
    return { doc: b.doc(), key, errors: [] }
  },
  validAnswer: (value) => value === 'join' || value === 'space' || value === 'hyphen',
  expectedText: (expected) => JOIN_LABELS[expected as JoinMode],
})
