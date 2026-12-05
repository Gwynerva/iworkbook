<script setup lang="ts">
const model=defineModel<'workbook'|'homework'>({default:'workbook'})
const props=defineProps<{pending?:number;idPrefix?:string}>()
const fallback=useId(),prefix=computed(()=>props.idPrefix||fallback)
const root=ref<HTMLElement>()
function select(value:'workbook'|'homework'){model.value=value}
function keyboard(e:KeyboardEvent){if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();select(e.key==='Home'?'workbook':e.key==='End'?'homework':model.value==='workbook'?'homework':'workbook');nextTick(()=>root.value?.querySelector<HTMLElement>('[aria-selected="true"]')?.focus())}
</script>
<template><nav ref="root" class="inline-flex shrink-0 gap-1" role="tablist" aria-label="Материал тетради" @keydown="keyboard"><button v-for="[value,label] in [['workbook','Тетрадь'],['homework','ДЗ']]" :key="value" role="tab" :id="`${prefix}-${value}-tab`" :aria-controls="`${prefix}-${value}`" :aria-selected="model===value" :tabindex="model===value?0:-1" class="mode-tab" :class="{active:model===value}" @click="select(value as 'workbook'|'homework')">{{label}} <span v-if="value==='homework'" class="ml-1">· {{pending||0}}</span></button></nav></template>
