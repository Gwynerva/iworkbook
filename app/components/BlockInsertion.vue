<script setup lang="ts">
import {BLOCK_LABELS,type BlockType} from '#shared/types'
const props=defineProps<{index:number;visible?:boolean;open?:boolean;moving?:boolean;disabled?:boolean;empty?:boolean}>()
const emit=defineEmits<{open:[];cancel:[];move:[];add:[type:BlockType]}>()
const root=ref<HTMLElement>(),trigger=ref<HTMLButtonElement>(),above=ref(false)
watch(()=>props.open,async value=>{if(!value)return;await nextTick();const r=root.value?.getBoundingClientRect();above.value=!!r&&innerHeight-r.bottom<210&&r.top>210;await nextTick();root.value?.querySelector<HTMLButtonElement>('[data-block-type]')?.focus()})
function cancel(){emit('cancel');nextTick(()=>trigger.value?.focus())}
</script>
<template><div ref="root" :data-insert-gap="index" class="relative flex h-11 items-center" :class="{'h-20':empty}" @keydown.esc.stop.prevent="cancel">
  <button ref="trigger" type="button" class="insert-block-area" :class="{'is-visible':visible||open||empty,'is-moving':moving}" :disabled="disabled" :tabindex="disabled?-1:0" :aria-expanded="moving?undefined:!!open" :aria-label="moving?'Переместить сюда':'Добавить блок…'" @click="moving?emit('move'):emit('open')"><MaterialIcon :name="moving?'move':'add'"/><span>{{moving?'Переместить сюда':'Добавить блок…'}}</span></button>
  <Transition name="pop"><div v-if="open&&!moving" class="absolute inset-x-0 z-40 flex items-start gap-2 rounded-md bg-surface-container py-3 pr-1 pl-3 text-on-surface shadow-elev-2" :class="above?'bottom-full origin-bottom':'top-full origin-top'" role="group" aria-label="Тип нового блока">
    <div class="flex min-w-0 flex-1 flex-wrap gap-2"><button v-for="(label,type) in BLOCK_LABELS" :key="type" type="button" class="chip" :data-block-type="type" @click="emit('add',type)">{{label}}</button></div><button type="button" class="icon-btn -mt-1" aria-label="Отменить добавление" title="Отменить добавление" @click="cancel"><MaterialIcon name="close"/></button>
  </div></Transition>
</div></template>
