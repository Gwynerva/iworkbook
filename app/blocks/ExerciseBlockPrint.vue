<script setup lang="ts">
// Упражнение на бумаге: образец, правило и само задание; с answers — вместе с правильными ответами
import { parseExercise, type ExerciseType } from '#shared/exercise'
import type { Block, ExerciseContent } from '#shared/types'

const props = defineProps<{ block: Block; answers?: boolean }>()
const type = computed(() => props.block.type as ExerciseType)
const content = computed(() => props.block.content as ExerciseContent)
const parsed = computed(() => parseExercise(type.value, content.value))
</script>

<template>
  <div>
    <p v-if="content.sample" class="mb-2 text-sm"><strong>Образец:</strong> {{ content.sample }}</p>
    <p v-if="content.instruction" class="mb-2 border p-2 text-sm whitespace-pre-wrap">{{ content.instruction }}</p>
    <!-- Свободный ответ: условие и строки для письма -->
    <template v-if="parsed.doc.prompt !== undefined">
      <p class="whitespace-pre-wrap">{{ parsed.doc.prompt }}</p>
      <p v-if="parsed.doc.minWords" class="text-sm italic">Не менее {{ parsed.doc.minWords }} слов.</p>
      <div v-for="i in 10" :key="i" class="h-9 border-b border-outline" />
    </template>
    <!-- Пары «слово — перевод»: карточки печатаются целиком, диктант — с пустым столбцом для ответа -->
    <table v-else-if="parsed.doc.pairs" class="w-full border-collapse">
      <tr v-for="p in parsed.doc.pairs" :key="p.key">
        <td class="w-1/2 border border-outline px-3 py-1.5">{{ p.front }}</td>
        <td class="border border-outline px-3 py-1.5">{{ p.back ?? (answers ? (parsed.key[p.key] as string[]).join(' / ') : '') }}</td>
      </tr>
    </table>
    <!-- Соответствие: два столбца, соединяют карандашом; с ответами — пары по строкам -->
    <table v-else-if="parsed.doc.match" class="w-full border-collapse">
      <tr v-for="(l, i) in parsed.doc.match.left" :key="l.id">
        <td class="w-1/2 border border-outline px-3 py-1.5"><img v-if="l.fileId" :src="`/files/${l.fileId}`" alt="" class="max-h-24" />{{ l.text }}</td>
        <td v-for="r in [answers ? parsed.doc.match.right.find((x) => x.id === parsed.key[l.id]) : parsed.doc.match.right[i]]" :key="r?.id" class="border border-outline px-3 py-1.5"><img v-if="r?.fileId" :src="`/files/${r.fileId}`" alt="" class="max-h-24" />{{ r?.text }}</td>
      </tr>
    </table>
    <ExerciseView v-else :type="type" :doc="parsed.doc" :show-key="answers ? parsed.key : undefined" />
  </div>
</template>
