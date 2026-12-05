<script setup lang="ts">
// Упражнения в тексте: пропуски, скобки, знаки между словами, выделение слов. Что именно показать,
// определяют токены разобранной разметки (Doc), поэтому компонент общий для всех таких упражнений.
import { shownValue, useExerciseTips, exerciseViewEmits, exerciseViewProps } from '../view'
import { tokenStarts } from '#shared/annotations'
import {
  JOIN_LABELS,
  slotNumber,
  slotSides,
  toolClass,
  toolLabel,
  type Token,
} from '#shared/exercise'
import { verdictClass } from '~/utils/verdicts'

const props = defineProps(exerciseViewProps)

const emit = defineEmits(exerciseViewEmits)

// Пока включён маркер, поля не отвечают на щелчки: указатель занят выделением
function canAnswer(_key: string) {
  return !!props.interactive && !props.highlighter && (props.type !== 'marks' || !!props.doc.tools?.length)
}
// Закрываем меню, только когда поле действительно закрылось, а не при каждом обновлении состояния с сервера
watch(() => props.interactive, () => { openMenu.value = null })

/** Открытое меню выбора (у скобки или у слова) */
const openMenu = ref<string | null>(null)

// Слово (с пропусками и местом для запятой после него) не разрывается переносом строки
const groups = computed(() => {
  const result: { word: boolean; tokens: Token[]; role?: string }[] = []
  if (props.type === 'members') {
    for (const token of props.doc.tokens) {
      const role = token.k === 'word' ? value(token.key) : undefined
      const space = result.at(-1)
      const previous = result.at(-2)
      if (typeof role === 'string' && previous?.role === role && space?.tokens[0]?.k === 'space') {
        result.pop()
        previous.tokens.push(...space.tokens, token)
      } else {
        result.push({ word: false, tokens: [token], role: typeof role === 'string' ? role : undefined })
      }
    }
    return result
  }
  for (const t of props.doc.tokens) {
    const boundary = t.k === 'space' || t.k === 'br'
    const last = result.at(-1)
    if (!boundary && last?.word) last.tokens.push(t)
    else result.push({ word: !boundary, tokens: [t] })
  }
  return result
})

// ---------- маркер ----------
// Движок общий (useMarker); здесь только позиции токенов в размечаемом тексте блока.
const root = ref<HTMLElement>()
const starts = computed(() => tokenStarts(props.doc))
function pos(t: Token) { return starts.value[t.i]! }
/** Цвет пометки на поле ответа: оно занимает одну позицию */
function hlOf(t: Token) {
  const p = pos(t)
  const range = props.highlights?.find(([from, to]) => from <= p && p < to)
  return range ? `hl hl-${range[2]}` : ''
}
const marker = useMarker(root, () => props.highlighter, () => props.highlights, (from, to, color) => emit('highlight', from, to, color))

function value(key: string): unknown {
  return shownValue(props, key)
}

function itemClass(key: string) {
  return verdictClass(props.verdicts?.[key])
}

// ---------- попап проверки ----------
// Мышь — по наведению, касание — по нажатию на закрытое поле, клавиатура — по фокусу.
const { tipKey, tipFocus, expected: tipExpected } = useExerciseTips(props, canAnswer)

/** Поле пропуска по ширине введённого текста, а не самого длинного варианта; пустое — на одну букву */
function gapWidth(key: string) {
  const v = value(key)
  return `${Math.max(1, typeof v === 'string' ? [...v].length : 0) + 1.4}ch`
}

function onGap(key: string, e: Event) {
  if (!canAnswer(key)) return
  const v = (e.target as HTMLInputElement).value
  emit('answer', key, v.trim() ? v : null)
}

function choose(key: string, v: unknown) {
  if (!canAnswer(key)) return
  openMenu.value = null
  emit('answer', key, v)
}

function toggleMenu(key: string) {
  if (canAnswer(key)) openMenu.value = openMenu.value === key ? null : key
}

/** Слово: единственный вид выделения ставится и снимается щелчком, из нескольких выбирают в меню */
function pickWord(key: string) {
  if (!canAnswer(key)) return
  const tools = props.doc.tools ?? []
  if (tools.length !== 1) { toggleMenu(key); return }
  emit('answer', key, value(key) === tools[0] ? null : tools[0])
}

function joined(t: Extract<Token, { k: 'bracket' }>, mode: unknown) {
  const [a, b] = t.parts
  if (mode === 'join') return a + b
  if (mode === 'hyphen') return `${a}-${b}`
  if (mode === 'space') return `${a} ${b}`
  return `(${a})${b}`
}

/** Знаки, которые ставятся в промежутки: один — щелчком, несколько — выбором из меню */
const marks = computed(() => props.doc.marks ?? [])
function toggleSlot(key: string) {
  if (!canAnswer(key)) return
  if (marks.value.length !== 1) { toggleMenu(key); return }
  const mark = marks.value[0]!
  emit('answer', key, value(key) === mark ? null : mark)
}
/** В одном месте бывает несколько знаков подряд («»,»): каждый следующий дописывается к уже поставленным */
function addMark(key: string, mark: string) {
  if (!canAnswer(key)) return
  const v = value(key)
  const current = typeof v === 'string' ? v : ''
  if (current.length < 6) emit('answer', key, current + mark)
}
/** Знаки места: закрывающие и запятые — сразу за словом, открывающие — перед следующим словом (после пробела) */
function slotText(t: Extract<Token, { k: 'slot' }>) {
  const sides = slotSides(value(t.key))
  const apart = !props.doc.numbered && props.doc.tokens[t.i + 1]?.k === 'space'
  const text = sides.left + (apart ? '' : sides.right)
  // В начале строки знак стоит перед словом: «— Привет»
  return t.key[0] === 'p' ? text.trimStart().replace(/—$/, '— ') : text
}
function slotOpening(key: string | undefined) {
  return key && !props.doc.numbered ? slotSides(value(key)).right : ''
}

function slotLabel(t: Extract<Token, { k: 'slot' }>) {
  const text = slotText(t)
  if (!props.doc.numbered) return text
  return `(${slotNumber(t.key) ?? ''}${value(t.key) ? ` ${text.trim()} ` : ''})`
}

/** Щелчок по пробелу ставит или убирает запятую перед ним */
function slotBefore(i: number) {
  const prev = props.doc.tokens[i - 1]
  return prev?.k === 'slot' ? prev.key : undefined
}

function onDocClick(e: MouseEvent) {
  if (!(e.target as HTMLElement).closest('[data-menu]')) { openMenu.value = null; tipKey.value = null }
}
onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))
</script>

<template>
  <div
    ref="root"
    class="exercise text-lg leading-[2.4] whitespace-pre-wrap"
    :class="{ highlighting: highlighter }"
    @pointerdown="marker.down"
    @pointermove="marker.move"
    @pointerup="marker.up"
    @pointercancel="marker.cancel"
  >
    <span
      v-for="(g, gi) in groups"
      :key="g.tokens[0]!.i"
      :data-g="type === 'members' && g.role ? undefined : gi" :data-token="type === 'members' && g.role ? undefined : g.tokens[0]!.i"
      :class="[g.role && toolClass(g.role), { 'word-group': g.word }]"
      ><template v-for="t in g.tokens" :key="t.i">
        <MarkText v-if="t.k === 'text'" :text="t.text" :start="pos(t)" :highlights="highlights" />
        <template v-else-if="t.k === 'space'"
          ><span
            v-if="slotBefore(t.i) && canAnswer(slotBefore(t.i)!)" class="space-slot" role="button" tabindex="0" aria-label="Знак перед следующим словом" :data-key="slotBefore(t.i)"
            @click="toggleSlot(slotBefore(t.i)!)" @keydown.enter.space.prevent="toggleSlot(slotBefore(t.i)!)"
            ><MarkText text=" " :start="pos(t)" :highlights="highlights" /></span
          ><MarkText v-else text=" " :start="pos(t)" :highlights="highlights"
          /><span v-if="slotOpening(slotBefore(t.i))" class="font-bold" :class="itemClass(slotBefore(t.i)!)">{{ slotOpening(slotBefore(t.i)) }}</span></template
        >
        <br v-else-if="t.k === 'br'" />

        <VerdictAnchor v-else-if="t.k === 'gap' && t.options" :k="t.key" :hide="openMenu === t.key" class="inline-block" :class="hlOf(t)" :data-m="pos(t)" data-atom data-menu>
          <button
            type="button"
            class="gap gap-choice"
            :class="[itemClass(t.key), { empty: value(t.key) === undefined }]"
            :disabled="!canAnswer(t.key)"
            :data-key="t.key"
            @click="toggleMenu(t.key)"
          >
            {{ value(t.key) ?? '…' }}
          </button>
          <template #menu><Transition name="pop"><span v-if="openMenu === t.key" :ref="fitToViewport" class="menu">
            <VerdictTip v-if="verdicts?.[t.key]" in-menu :verdict="verdicts[t.key]!" :expected="tipExpected(t.key)" />
            <button v-for="option in t.options" :key="option" type="button" :class="{ on: value(t.key) === option }" @click="choose(t.key, option)">{{ option }}</button>
            <button type="button" class="text-body-medium text-on-surface-variant" @click="choose(t.key, null)">сбросить</button>
          </span></Transition></template>
        </VerdictAnchor>

        <VerdictAnchor v-else-if="t.k === 'gap'" :k="t.key" class="inline-block" :class="hlOf(t)" :data-m="pos(t)" data-atom data-menu>
          <input
            :value="value(t.key) ?? ''"
            :readonly="!canAnswer(t.key)"
            :style="{ width: gapWidth(t.key) }"
            class="gap"
            :class="itemClass(t.key)"
            :data-key="t.key"
            v-bind="NO_SUGGEST"
            @input="onGap(t.key, $event)"
            @focus="tipFocus(t.key, true)"
            @blur="tipFocus(t.key, false)"
          />
        </VerdictAnchor>

        <VerdictAnchor v-else-if="t.k === 'bracket'" :k="t.key" :hide="openMenu === t.key" class="inline-block" :class="hlOf(t)" :data-m="pos(t)" data-atom data-menu>
          <button
            type="button"
            class="bracket"
            :class="[itemClass(t.key), { empty: value(t.key) === undefined, choosable: canAnswer(t.key) }]"
            :disabled="!canAnswer(t.key)"
            :data-key="t.key"
            @click="toggleMenu(t.key)"
          >
            {{ joined(t, value(t.key)) }}
          </button>
          <template #menu><Transition name="pop"><span v-if="openMenu === t.key" :ref="fitToViewport" class="menu">
            <VerdictTip v-if="verdicts?.[t.key]" in-menu :verdict="verdicts[t.key]!" :expected="tipExpected(t.key)" />
            <button v-for="(label, mode) in JOIN_LABELS" :key="mode" type="button" @click="choose(t.key, mode)">
              {{ joined(t, mode) }} <span class="text-body-medium text-on-surface-variant">— {{ label }}</span>
            </button>
            <button type="button" class="text-body-medium text-on-surface-variant" @click="choose(t.key, null)">сбросить</button>
          </span></Transition></template>
        </VerdictAnchor>

        <VerdictAnchor v-else-if="t.k === 'slot'" :k="t.key" :hide="openMenu === t.key" class="inline-block" :class="hlOf(t)" :data-m="pos(t)" data-atom data-menu>
          <button type="button" class="slot" :class="[itemClass(t.key), { filled: !!slotText(t), choosable: canAnswer(t.key) }]" :disabled="!canAnswer(t.key)" :data-key="t.key" @click="toggleSlot(t.key)">
            <template v-if="doc.numbered || slotText(t)">
              <template v-for="(part, index) in slotLabel(t).split(/(—)/)" :key="index">
                <span v-if="part === '—'" class="slot-dash">—</span><template v-else>{{ part }}</template>
              </template>
            </template>
            <span v-else-if="verdicts?.[t.key] === 'empty'" class="v-caret" aria-label="Не указано">‸</span>
          </button>
          <template #menu><Transition name="pop"><span v-if="openMenu === t.key" :ref="fitToViewport" class="menu">
            <VerdictTip v-if="verdicts?.[t.key]" in-menu :verdict="verdicts[t.key]!" :expected="tipExpected(t.key)" />
            <span class="flex flex-wrap px-1">
              <button v-for="mark in marks" :key="mark" type="button" class="state-layer min-h-10 min-w-10 rounded-sm font-bold" @click="addMark(t.key, mark)">{{ mark }}</button>
            </span>
            <button type="button" class="text-body-medium text-on-surface-variant" @click="choose(t.key, null)">Убрать</button>
          </span></Transition></template>
        </VerdictAnchor>

        <!-- слово — кнопка для клавиатуры (role="button"), но остаётся текстом: по нему работает маркер -->
        <VerdictAnchor v-else-if="t.k === 'word'" :k="t.key" :hide="openMenu === t.key" :class="{ 'inline-block': type !== 'members' }" data-menu :data-token="g.role ? t.i : undefined" :data-g="g.role ? gi : undefined">
          <span
            class="word"
            :class="[
              type !== 'members' && value(t.key) ? toolClass(value(t.key) as string) : '',
              itemClass(t.key),
              { pickable: canAnswer(t.key) },
            ]"
            :role="canAnswer(t.key) ? 'button' : undefined"
            :tabindex="canAnswer(t.key) ? 0 : undefined"
            :aria-pressed="canAnswer(t.key) ? !!value(t.key) : undefined"
            :data-key="t.key"
            @click="pickWord(t.key)"
            @keydown.enter.space.prevent="pickWord(t.key)"
            ><MarkText :text="t.text" :start="pos(t)" :highlights="highlights" /></span>
          <template #menu><Transition name="pop"><span v-if="openMenu === t.key" :ref="fitToViewport" class="menu">
            <VerdictTip v-if="verdicts?.[t.key]" in-menu :verdict="verdicts[t.key]!" :expected="tipExpected(t.key)" />
            <button
              v-for="tool in doc.tools"
              :key="tool"
              type="button"
              :class="{ on: value(t.key) === tool }"
              @click="choose(t.key, tool)"
            >
              <span :class="toolClass(tool)">{{ toolLabel(tool) }}</span>
            </button>
            <button type="button" class="text-body-medium text-on-surface-variant" @click="choose(t.key, null)">сбросить</button>
          </span></Transition></template>
        </VerdictAnchor>
      </template></span
    >
  </div>
</template>
