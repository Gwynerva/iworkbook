<script setup lang="ts">
import { find } from 'linkifyjs'
import { homeworkLinks, homeworkUrl } from '#shared/homeworkLinks'
import type { HomeworkLink } from '#shared/types'

const props = defineProps<{ text: string; links?: HomeworkLink[] }>()
const parts = computed(() => {
  const parts: { text: string; href?: string }[] = []
  function plain(text: string) {
    let offset = 0
    for (const match of find(text, 'url')) {
      const href = homeworkUrl(match.value)
      if (!href) continue
      parts.push({ text: text.slice(offset, match.start) }, { text: match.value, href })
      offset = match.end
    }
    parts.push({ text: text.slice(offset) })
  }
  let offset = 0
  for (const link of homeworkLinks(props.links, props.text) ?? []) {
    plain(props.text.slice(offset, link.from))
    parts.push({ text: props.text.slice(link.from, link.to), href: link.href })
    offset = link.to
  }
  plain(props.text.slice(offset))
  return parts
})
</script>
<template>
  <span><template v-for="(part,i) in parts" :key="i"><a v-if="part.href" :href="part.href" target="_blank" rel="noopener noreferrer" class="text-primary underline">{{ part.text }}</a><template v-else>{{ part.text }}</template></template></span>
</template>
