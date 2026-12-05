<script setup lang="ts">
import { exerciseViewEmits, exerciseViewProps, shownValue } from '../view'
import { tokenStarts } from '#shared/annotations'
import { vowel } from '#shared/exercises/stress'
import { verdictClass } from '~/utils/verdicts'
const props = defineProps(exerciseViewProps), emit = defineEmits(exerciseViewEmits)
const words = computed(() => props.doc.tokens.filter(t => t.k === 'word'))
const starts = computed(() => tokenStarts(props.doc))
const root = ref<HTMLElement>()
const marker = useMarker(root, () => props.highlighter, () => props.highlights, (f,t,c) => emit('highlight',f,t,c))
function accented(word: string, index: unknown) {
  return [...word].map((ch,i) => i === index ? ch.toUpperCase() : ch).join('')
}
function choose(key: string, index: number) {
  emit('answer', key, shownValue(props,key) === index ? null : index)
}
</script>

<template>
  <div ref="root" class="exercise flex flex-wrap items-start gap-x-4 gap-y-2 text-lg" :class="{highlighting: highlighter}" @pointerdown="marker.down" @pointermove="marker.move" @pointerup="marker.up" @pointercancel="marker.cancel" @click="marker.click">
    <span v-for="(word,w) in words" :key="word.key" class="word whitespace-nowrap" :class="verdictClass(verdicts?.[word.key])" :data-key="word.key" :data-presence-field="w">
      <MarkText v-if="highlighter || !interactive" :text="accented(word.text,shownValue(props,word.key))" :start="starts[word.i]!" :highlights="highlights" />
      <template v-else v-for="(ch,i) in word.text" :key="i">
        <button
          v-if="vowel(ch)" type="button"
          class="state-layer min-h-9 rounded-xs text-primary underline decoration-dotted underline-offset-4"
          :aria-label="word.text + ', буква ' + ch + ', позиция ' + (i+1)"
          :aria-pressed="shownValue(props,word.key) === i" @click="choose(word.key,i)"
        ><MarkText :text="shownValue(props,word.key) === i ? ch.toUpperCase() : ch" :start="starts[word.i]!+i" :highlights="highlights" /></button><MarkText v-else :text="ch" :start="starts[word.i]!+i" :highlights="highlights" />
      </template>
      <span v-if="typeof expected?.[word.key] === 'number'" class="ml-1 text-body-small text-on-surface-variant">{{ accented(word.text, expected[word.key]) }}</span>
    </span>
  </div>
</template>
