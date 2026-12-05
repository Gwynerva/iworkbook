<script setup lang="ts">
// Поле ответа с попапом проверки (логика — useVerdictTips того упражнения, через inject).
// Попап виден, пока tipKey совпадает с k и у поля есть вердикт; hide прячет его (например, открыто меню выбора).
// Слот menu — меню выбора варианта, оно позиционируется от этого же якоря.
defineProps<{ k: string; hide?: boolean }>()
const tips = inject(VERDICT_TIPS)!
function fit(c: unknown) { fitToViewport((c as { $el?: unknown } | null)?.$el) }
</script>

<template>
  <span class="relative" @pointerenter="(e) => tips.tipEnter(e, k)" @pointerleave="(e) => tips.tipLeave(e, k)" @pointerup="(e) => tips.tipTap(e, k)"
    ><slot /><Transition name="pop"><VerdictTip v-if="!hide && tips.tipKey.value === k && tips.verdict(k)" :ref="fit" :verdict="tips.verdict(k)!" :expected="tips.expected(k)" /></Transition><slot name="menu"
  /></span>
</template>
