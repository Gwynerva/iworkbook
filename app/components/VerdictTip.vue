<script setup lang="ts">
import type { Verdict } from '#shared/exercise'
import { VERDICT_LABELS } from '~/utils/verdicts'

// Попап проверки над полем ответа. inMenu — та же плашка шапкой внутри меню выбора варианта.
defineProps<{ verdict: Verdict; expected?: string; inMenu?: boolean }>()
</script>

<template>
  <span class="verdict-tip" :class="[`v-${verdict}`, { 'in-menu': inMenu }]" role="status">
    <span class="verdict-tip-head"><span class="verdict-dot" aria-hidden="true" />{{ VERDICT_LABELS[verdict] }}</span>
    <span v-if="expected && verdict !== 'ok'" class="verdict-tip-answer">Правильно: <b>{{ expected }}</b></span>
  </span>
</template>
