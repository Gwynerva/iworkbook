import { describe, expect, it } from 'vitest'
import { annotationLength, applyHighlight, exerciseFields, highlightPieces, isHighlighted, tokenStarts } from '../../shared/annotations'
import { normalizeBlock } from '../../shared/blocks/canonical'
import { evaluate, expectedText, parseExercise, score, slotSides } from '../../shared/exercise'
import { docText, writingText } from '../../shared/text'

describe('gaps', () => {
  const p = parseExercise('gaps', { text: 'уд/а/рать без оглядки, пол/о/а/скать\nзам/и/рать' })
  it('находит пропуски и варианты', () => {
    expect(p.doc.keys).toEqual(['g0', 'g1', 'g2'])
    // Несколько вариантов — выбор: правильный записан первым, ученику варианты приходят перемешанными
    expect(p.key).toEqual({ g0: ['а'], g1: ['о'], g2: ['и'] })
    expect(p.errors).toEqual([])
    const gaps = p.doc.tokens.filter((t) => t.k === 'gap')
    expect(gaps.map((t) => t.k === 'gap' && t.options && [...t.options].sort())).toEqual([undefined, ['а', 'о'], undefined])
  })
  it('две вставки в одном слове отличает от вариантов одной вставки', () => {
    const keys = (text: string) => Object.values(parseExercise('gaps', { text }).key)
    expect(keys('м/о/л/о/ко')).toEqual([['о'], ['о']])
    expect(keys('пр/е/красн/ы/й')).toEqual([['е'], ['ы']])
    expect(keys('в/о/зр/а/ст')).toEqual([['о'], ['а']])
    expect(keys('уд/а/е/и/вший')).toEqual([['а']])
    expect(keys('стекля/нн/н/ый')).toEqual([['нн']])
    expect(keys('учи/тся/ться/')).toEqual([['тся']])
    expect(keys('сер/а/я/ пт/и/ы/ц/а/')).toEqual([['а'], ['и'], ['а']])
  })
  it('слеш без пары и экранированный слеш — обычный текст', () => {
    const q = parseExercise('gaps', { text: 'и/или, км\\/ч, 1\\/2, к/о/т' })
    expect(q.doc.keys).toEqual(['g0'])
    expect(q.errors).toEqual([])
    expect(docText(q.doc)).toBe('и/или, км/ч, 1/2, к_т')
  })
  it('проверяет без учёта регистра и пробелов', () => {
    const v = evaluate('gaps', p.doc, p.key, { g0: ' А ', g1: 'о', g2: 'е' }, false)
    expect(v).toEqual({ g0: 'ok', g1: 'ok', g2: 'bad' })
  })
  it('пустые места отмечаются «не указано» только при раскрытии', () => {
    expect(evaluate('gaps', p.doc, p.key, { g0: 'а' }, false)).toEqual({ g0: 'ok' })
    expect(evaluate('gaps', p.doc, p.key, { g0: 'а' }, true)).toEqual({ g0: 'ok', g1: 'empty', g2: 'empty' })
  })
  it('пустые скобки — ошибка разметки', () => {
    expect(parseExercise('gaps', { text: 'уд//рать' }).errors.length).toBe(1)
  })
})

describe('brackets', () => {
  const p = parseExercise('brackets', { text: '/пол-яблока/, в/пол+голоса/, /не был/, и/или, да\\/нет' })
  it('понимает три вида написания', () => {
    expect(p.key).toEqual({ b0: 'hyphen', b1: 'join', b2: 'space' })
    expect(p.errors).toEqual([])
  })
  it('слеши без двух частей со знаком остаются текстом', () => {
    expect(docText(p.doc)).toBe('(пол)яблока, в(пол)голоса, (не)был, и/или, да/нет')
    expect(parseExercise('brackets', { text: 'он/она и /не был/' }).key).toEqual({ b0: 'space' })
  })
  it('считает результат', () => {
    expect(score('brackets', p.doc, p.key, { b0: 'hyphen', b1: 'space' })).toEqual({ total: 3, correct: 1, wrong: 1, answered: 2 })
  })
})

describe('punctuation', () => {
  const p = parseExercise('punctuation', { text: 'Когда стемнело, мы пошли домой. Шёл дождь, и дул ветер.' })
  it('убирает запятые и ставит места для них после каждого слова', () => {
    expect(docText(p.doc)).toBe('Когда стемнело мы пошли домой. Шёл дождь и дул ветер.')
    expect(Object.keys(p.key).length).toBe(2)
    expect(p.doc.keys.length).toBe(10)
  })
  it('лишняя запятая — ошибка, недостающая видна после «Готово»', () => {
    const [first] = Object.keys(p.key)
    const extra = p.doc.keys.find((k) => !p.key[k])!
    const v = evaluate('punctuation', p.doc, p.key, { [first!]: ',', [extra]: ',' }, true)
    expect(v[first!]).toBe('ok')
    expect(v[extra]).toBe('bad')
    expect(Object.values(v).filter((x) => x === 'empty').length).toBe(1)
  })
})

describe('members', () => {
  const p = parseExercise('members', { text: 'Мальчик быстро бежал по лесу.', roles: { w0: 'subj', w2: 'pred', w9: 'obj' } })
  it('слова отделены от знаков, лишние роли отброшены', () => {
    expect(p.doc.keys).toEqual(['w0', 'w1', 'w2', 'w3', 'w4'])
    expect(p.key).toEqual({ w0: 'subj', w2: 'pred' })
    expect(p.doc.tools?.length).toBe(5)
  })
  it('проверяет роли', () => {
    expect(evaluate('members', p.doc, p.key, { w0: 'subj', w1: 'adv' }, true)).toEqual({ w0: 'ok', w1: 'bad', w2: 'empty' })
  })
})

describe('ударение', () => {
  it('даёт слова без ключа и проверяет позицию гласной в каждом вхождении', () => {
    const p = parseExercise('stress', { text: 'Иксы\nвсё-тАки Иксы ёлка ЁлкА' })
    expect(p.doc.tokens.filter(t => t.k === 'word').map(t => t.text)).toEqual(['иксы','всё-таки','иксы','ёлка','ёлка'])
    expect(p.key).toEqual({w0:0,w1:5,w2:0})
    expect(p.errors).toHaveLength(2)
    expect(evaluate('stress', p.doc, p.key, {w0:0,w1:2}, true)).toEqual({w0:'ok',w1:'bad',w2:'empty'})
    expect(parseExercise('stress',{text:'Ёлка'}).key.w0).toBe(0)
  })
})

it('не разделяет слово при смене начертания в редактируемом тексте', () => {
  expect(writingText('<p>сл<strong>ов</strong>о</p><p>и&nbsp;пример</p>')).toBe('слово и пример')
})

describe('marks', () => {
  it('выбор ограничен разрешёнными маркерами', () => {
    const p = parseExercise('marks', { text: 'Красный мак', roles: { w0: 'red', w1: 'bold' }, tools: ['red', 'bgYellow'] })
    expect(p.doc.tools).toEqual(['red', 'bgYellow'])
    expect(p.key).toEqual({ w0: 'red' })
  })
})

describe('table', () => {
  const p = parseExercise('table', { text: 'Слитно: полчаса, полдень\nЧерез дефис: пол-яблока\nбез двоеточия' })
  it('столбцы, карточки и ошибки разметки', () => {
    expect(p.doc.columns).toEqual(['Слитно', 'Через дефис'])
    expect(p.doc.cards?.map((c) => c.text).sort()).toEqual(['пол-яблока', 'полдень', 'полчаса'])
    expect(p.errors.length).toBe(1)
  })
  it('перемешивание стабильно', () => {
    const again = parseExercise('table', { text: 'Слитно: полчаса, полдень\nЧерез дефис: пол-яблока\nбез двоеточия' })
    expect(again.doc.cards).toEqual(p.doc.cards)
  })
  it('проверяет столбец', () => {
    const card = p.doc.cards!.find((c) => c.text === 'пол-яблока')!
    expect(evaluate('table', p.doc, p.key, { [card.key]: 1 }, false)).toEqual({ [card.key]: 'ok' })
  })
})

describe('essay', () => {
  it('условие, подсчёт слов, без проверки', async () => {
    const { countWords } = await import('../../shared/exercise')
    const p = parseExercise('essay', { text: 'Напишите сочинение', minWords: 150 })
    expect(p.doc.prompt).toBe('Напишите сочинение')
    expect(p.doc.minWords).toBe(150)
    expect(countWords('Жил-был кот, а  ещё — пёс! 2024 год.')).toBe(7)
    expect(evaluate('essay', p.doc, p.key, { a: 'текст' }, true)).toEqual({})
    expect(score('essay', p.doc, p.key, { a: 'текст' }).answered).toBe(1)
  })
})

describe('cards и dictation', () => {
  const text = 'apple — яблоко\ncar\tмашина | автомобиль\nбез разделителя'
  it('карточки: обе стороны у ученика, «знаю» считается', () => {
    const p = parseExercise('cards', { text })
    expect(p.doc.pairs).toEqual([
      { key: 'c0', front: 'apple', back: 'яблоко' },
      { key: 'c1', front: 'car', back: 'машина | автомобиль' },
    ])
    expect(p.errors.length).toBe(1)
    expect(evaluate('cards', p.doc, p.key, { c0: 'known' }, true)).toEqual({})
    expect(score('cards', p.doc, p.key, { c0: 'known', c1: 'unknown' })).toEqual({ total: 2, correct: 1, wrong: 0, answered: 2 })
  })
  it('диктант: ученику только вопрос, варианты ответа через |', () => {
    const p = parseExercise('dictation', { text })
    expect(p.doc.pairs).toEqual([{ key: 'd0', front: 'apple' }, { key: 'd1', front: 'car' }])
    expect(evaluate('dictation', p.doc, p.key, { d0: ' Яблоко ', d1: 'автомобиль' }, false)).toEqual({ d0: 'ok', d1: 'ok' })
  })
  it('диктант наоборот: показываем перевод, пишем слово', () => {
    const p = parseExercise('dictation', { text: 'apple — яблоко', reverse: true })
    expect(p.doc.pairs?.[0]?.front).toBe('яблоко')
    expect(p.key).toEqual({ d0: ['apple'] })
  })
})
// A colon-only exercise must keep the commas supplied in the source.
it('preserves punctuation that is not being practiced', () => {
  const p = parseExercise('punctuation', {text:'Мебель: столы, стулья.', marks:[':']})
  expect(p.doc.tokens.filter(t=>t.k==='text').map(t=>t.text)).toContain('столы,')
  expect(Object.values(p.key)).toEqual([':'])
})

describe('punctuation: набор знаков', () => {
  it('прежние виды — тот же блок с одним знаком; ключи мест не меняются', () => {
    const commas = parseExercise('punctuation', { text: 'Да, нет — да: нет.' })
    expect(commas.doc.marks).toEqual([','])
    expect(commas.key).toEqual({ s0: ',' })
    const dashes = parseExercise('punctuation', { text: 'Да, нет — да: нет.', marks: ['—'] })
    // Тире бывает и в начале строки: там своё место p0, места после слов считаются как раньше
    expect(dashes.doc.keys).toEqual(['p0', 's0', 's1', 's2', 's3'])
    expect(dashes.key).toEqual({ s1: '—' })
    expect(docText(dashes.doc)).toBe('Да, нет да: нет.')
  })
  it('несколько знаков подряд — один ответ места', () => {
    const p = parseExercise('punctuation', { text: 'Он сказал: «Привет», — и ушёл.', marks: [',', '—', ':', '«', '»'] })
    expect(docText(p.doc)).toBe('Он сказал Привет и ушёл.')
    expect(p.key).toEqual({ s1: ':«', s2: '»,—' })
    expect(evaluate('punctuation', p.doc, p.key, { s1: ':«', s2: '»,' }, false)).toEqual({ s1: 'ok', s2: 'bad' })
    expect(expectedText('punctuation', p.doc, p.key, 's2')).toBe('» , —')
  })
  it('кавычки и тире в начале строки попадают в своё место', () => {
    const p = parseExercise('punctuation', { text: '«Ревизор» идёт.\n— Привет!', marks: ['«', '»', '—'] })
    expect(p.key).toEqual({ p0: '«', s0: '»', p1: '—' })
    expect(docText(p.doc)).toBe('Ревизор идёт. Привет!')
  })
  it('знак, который ученик не расставляет, остаётся в тексте по свою сторону от места', () => {
    const p = parseExercise('punctuation', { text: '(да), нет' })
    expect(p.doc.tokens.filter((t) => t.k === 'text').map((t) => t.k === 'text' && t.text)).toEqual(['(да)', 'нет'])
    const q = parseExercise('punctuation', { text: 'слово». Дальше', marks: ['»'] })
    expect(q.doc.tokens.map((t) => (t.k === 'text' ? t.text : t.k))).toEqual(['слово', 'slot', '.', 'space', 'Дальше', 'slot'])
  })
  it('открывающие знаки показываются перед следующим словом', () => {
    expect(slotSides(':«')).toEqual({ left: ':', right: '«' })
    expect(slotSides('»,—')).toEqual({ left: '», —', right: '' })
    expect(slotSides(',')).toEqual({ left: ',', right: '' })
  })
  it('канонический вид: запятая по умолчанию не хранится, чужие знаки отбрасываются', () => {
    expect(normalizeBlock({ id: 'p', type: 'punctuation', title: '', content: { text: 'Да, нет', marks: [','] } }).content).toEqual({ text: 'Да, нет' })
    expect(normalizeBlock({ id: 'p', type: 'punctuation', title: '', content: { text: 'Да, нет', marks: ['»', 'x', ','] } }).content).toEqual({ text: 'Да, нет', marks: [',', '»'] })
  })
})

describe('matching', () => {
  const content = { text: '', pairs: [{ left: { text: 'кот' }, right: { text: 'cat' } }, { left: { fileId: 'f1' }, right: { text: 'dog' } }, { left: { text: 'лишнее' }, right: {} }] }
  const p = parseExercise('matching', content)
  it('пары становятся ключом ответов, правый столбец перемешан, неполная пара — ошибка', () => {
    expect(p.doc.keys).toEqual(['m0', 'm1'])
    expect(p.key).toEqual({ m0: 'r0', m1: 'r1' })
    expect(p.doc.match?.left).toEqual([{ id: 'm0', text: 'кот' }, { id: 'm1', fileId: 'f1' }])
    expect(p.doc.match?.right.map((r) => r.id).sort()).toEqual(['r0', 'r1'])
    expect(p.errors).toEqual(['Пара 3: заполните обе стороны'])
  })
  it('проверяет связи и называет правильную пару', () => {
    expect(evaluate('matching', p.doc, p.key, { m0: 'r0', m1: 'r0' }, true)).toEqual({ m0: 'ok', m1: 'bad' })
    expect(score('matching', p.doc, p.key, { m0: 'r0' })).toEqual({ total: 2, correct: 1, wrong: 0, answered: 1 })
    expect(expectedText('matching', p.doc, p.key, 'm1')).toBe('dog')
  })
  it('канонический вид убирает пустые пары и поля', () => {
    expect(normalizeBlock({ id: 'm', type: 'matching', title: '', content: { text: '', pairs: [{ left: { text: ' ' }, right: {} }, { left: { text: 'а', fileId: '' }, right: { fileId: 'f' } }] } }).content)
      .toEqual({ text: '', pairs: [{ left: { text: 'а' }, right: { fileId: 'f' } }] })
  })
})

describe('пометки маркером', () => {
  it('добавляет инструкцию и образец после существующих позиций слов', () => {
    const doc = parseExercise('stress', { text: 'Иксы тОрты', sample: 'раз', instruction: 'два' }).doc
    expect(tokenStarts(doc)).toEqual([0, 4, 5, 10])
    expect(exerciseFields(doc)).toEqual([
      { id: 'sample', text: 'раз', offset: 10 },
      { id: 'instruction', text: 'два', offset: 13 },
    ])
    expect(annotationLength(doc)).toBe(16)
  })
  it('размечает исходный текст и заполненные учителем ячейки', () => {
    const { doc } = parseExercise('fillTable', { rows: [[
      { id: 'c-a', text: 'кот' }, { id: 'c-b', text: '' }, { id: 'c-c', text: 'кит' },
    ]] })
    expect(exerciseFields(doc).map(f => [f.id, f.offset])).toEqual([['c-a', 0], ['c-c', 3]])
    const edited = parseExercise('editing', { text: '<p>А<b>&amp;Б</b></p>', sample: 'обзор' }).doc
    expect(exerciseFields(edited)[1]?.offset).toBe(3)
  })
  it('закрашивает, перекрашивает, вырезает и сливает отрезки', () => {
    let r = applyHighlight([], 2, 5, 'yellow')
    r = applyHighlight(r, 5, 8, 'yellow')
    expect(r).toEqual([[2, 8, 'yellow']])
    r = applyHighlight(r, 4, 6, 'blue')
    expect(r).toEqual([[2, 4, 'yellow'], [4, 6, 'blue'], [6, 8, 'yellow']])
    r = applyHighlight(r, 3, 7, null)
    expect(r).toEqual([[2, 3, 'yellow'], [7, 8, 'yellow']])
    expect(applyHighlight(r, 0, 100, null)).toEqual([])
  })
  it('повторное выделение распознаётся только на целиком закрашенном отрезке', () => {
    const r = applyHighlight(applyHighlight([], 0, 3, 'yellow'), 3, 6, 'yellow')
    expect(isHighlighted(r, 1, 5, 'yellow')).toBe(true)
    expect(isHighlighted(r, 1, 7, 'yellow')).toBe(false)
    expect(isHighlighted(r, 1, 5, 'blue')).toBe(false)
    expect(isHighlighted([[0, 2, 'yellow'], [3, 5, 'yellow']], 0, 5, 'yellow')).toBe(false)
  })
  it('делит текст на кусочки для отрисовки', () => {
    expect(highlightPieces([[2, 4, 'yellow'], [6, 20, 'blue']], 3, 5)).toEqual([{ from: 3, to: 4, color: 'yellow' }, { from: 4, to: 6 }, { from: 6, to: 8, color: 'blue' }])
    expect(highlightPieces([], 3, 2)).toEqual([{ from: 3, to: 5 }])
  })
  it('в упражнении с токенами размечается каждый символ, пробел и поле ответа — по одной позиции', () => {
    const doc = parseExercise('gaps', { text: 'м/о/л/о/ко и кот' }).doc
    // м · [о] · л · [о] · ко · пробел · и · пробел · кот
    expect(tokenStarts(doc)).toEqual([0, 1, 2, 3, 4, 6, 7, 8, 9, 12])
    expect(annotationLength(doc)).toBe(12)
  })
})
