<script setup lang="ts">
import { studentStyle, activityLabel, activityTitle, initials, studentLink } from '#shared/students'
import type { StudentSummary } from '#shared/types'
import type { WorkbookItem } from '~/components/WorkbookRow.vue'

definePageMeta({ middleware: 'teacher' })

interface StudentItem extends StudentSummary {
  alias: string
  color?: string
  linkCode: string
  online: boolean
  workbookId: string
  workbookTitle: string
  workbookIcon: string | null
}

const { status, refresh: refreshAuth, logout } = useAuth()
useHead({ title: () => pageTitle('Кабинет учителя', status.value?.teacherName) })
const [{ data: workbooks, refresh: refreshWorkbooks }, { data: students }] = await Promise.all([
  useFetch<WorkbookItem[]>('/api/workbooks', { default: () => [] }),
  useFetch<StudentItem[]>('/api/students', { default: () => [] }),
])
const newTitle = ref('')
const { attempt, upload } = useApi()
const { copied, copy } = useCopyText()
const origin = import.meta.client ? location.origin : ''
const now = ref(Date.now())
let clock: ReturnType<typeof setInterval> | undefined
onMounted(() => (clock = setInterval(() => (now.value = Date.now()), 30000)))
onBeforeUnmount(() => clearInterval(clock))

async function create() {
  const created = await attempt(() => $fetch<{ id: string }>('/api/workbooks', { method: 'POST', body: { title: newTitle.value } }))
  if (created) await navigateTo(`/e/${created.id}`)
}

const importInput = ref<HTMLInputElement>()
const importing = ref(false)
/** Новая тетрадь из файла, скачанного кнопкой «Скачать тетрадь файлом» в редакторе */
async function importWorkbook(event: Event) {
  const input = event.target as HTMLInputElement, file = input.files?.[0]
  input.value = ''
  if (!file) return
  importing.value = true
  const form = new FormData()
  form.append('file', file)
  const created = await attempt(() => $fetch<{ id: string }>('/api/workbooks/import', { method: 'POST', body: form }))
  importing.value = false
  if (created) await navigateTo(`/e/${created.id}`)
}

const { prompt } = useDialogs()
async function rename() {
  const name = await prompt({ title: 'Имя учителя', text: 'Его видят ученики рядом с названием тетради.', label: 'Имя', value: status.value?.teacherName || '', maxlength: 80 })
  if (!name) return
  await attempt(async () => {
    await $fetch('/api/settings/teacher', { method: 'PUT', body: { name } })
    await refreshAuth()
  })
}

// Иконка сайта: шапки и favicon
const iconBusy = ref(false)
async function setSiteIcon(e: Event) {
  iconBusy.value = true
  await upload(e, { image: true, kind: 'icon' }, (saved) => saveSiteIcon(saved.id))
  iconBusy.value = false
}
async function removeSiteIcon() {
  await attempt(() => saveSiteIcon(null))
}
async function saveSiteIcon(fileId: string | null) {
  await $fetch('/api/settings/site-icon', { method: 'PUT', body: { fileId } })
  await refreshAuth()
  refreshFavicon()
}

const iconInput = ref<HTMLInputElement>()

// Порядок тетрадей — перетаскивание за grip (SortableJS)
const list = ref<HTMLElement>()
useSortable(list, {
  async onSort({ oldIndex, newIndex }) {
    const next = moveItem(workbooks.value, oldIndex, newIndex)
    workbooks.value = next
    if (!(await attempt(async () => { await $fetch('/api/workbooks/order', { method: 'PUT', body: { ids: next.map((w) => w.id) } }); return true }))) await refreshWorkbooks()
  },
})

</script>

<template>
  <div class="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
    <!-- Top app bar -->
    <header class="flex h-16 items-center gap-2">
      <UiMenu align="start" label="Иконка сайта и имя учителя" content-class="w-64">
        <template #trigger>
          <button type="button" class="state-layer flex min-w-0 items-center gap-3 rounded-full py-1 pr-4 pl-1 text-left">
            <WorkbookIcon :src="status?.siteIconUrl" size="lg" fallback="site" :busy="iconBusy" />
            <span class="min-w-0">
              <span class="block truncate text-title-medium font-medium text-on-surface">{{ status?.teacherName || 'Укажите имя' }}</span>
              <span class="block text-label-medium text-on-surface-variant">Кабинет учителя</span>
            </span>
          </button>
        </template>
        <UiMenuItem icon="person" @select="rename">Изменить имя</UiMenuItem>
        <UiMenuItem icon="upload" :disabled="iconBusy" @select="iconInput?.click()">{{ status?.siteIconUrl ? 'Заменить иконку сайта' : 'Загрузить иконку сайта' }}</UiMenuItem>
        <UiMenuItem v-if="status?.siteIconUrl" icon="delete" @select="removeSiteIcon">Убрать иконку сайта</UiMenuItem>
      </UiMenu>
      <input ref="iconInput" type="file" accept="image/*" class="sr-only" tabindex="-1" aria-hidden="true" @change="setSiteIcon" />
      <div class="flex-1" />
      <DisplaySettings />
      <button type="button" class="icon-btn" title="Выйти" aria-label="Выйти" @click="logout"><MaterialIcon name="logout" /></button>
    </header>

    <main class="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <section aria-labelledby="workbooks-title">
        <div class="mb-3 flex items-baseline justify-between gap-3 px-1">
          <h2 id="workbooks-title" class="text-title-large text-on-surface">Тетради</h2>
          <span class="text-label-large text-on-surface-variant">{{ workbooks.length }}</span>
        </div>
        <form class="mb-3 flex items-center gap-2" @submit.prevent="create">
          <input v-model="newTitle" class="input-md flex-1" aria-label="Название новой тетради" placeholder="Название новой тетради" />
          <button class="btn-filled shrink-0 max-sm:!px-4" aria-label="Создать тетрадь"><MaterialIcon name="add" /><span class="hidden sm:inline">Создать</span></button>
          <button type="button" class="btn-outlined shrink-0 max-sm:!px-4" :disabled="importing" title="Создать тетрадь из файла" aria-label="Импортировать тетрадь из файла" @click="importInput?.click()"><UiSpinner v-if="importing" size="sm" /><MaterialIcon v-else name="upload" /><span class="hidden sm:inline">Импорт</span></button>
          <input ref="importInput" type="file" accept=".zip,application/zip" class="sr-only" tabindex="-1" aria-hidden="true" @change="importWorkbook" />
        </form>
        <div v-if="!workbooks.length" class="rounded-md border border-dashed border-outline-variant px-6 py-12 text-center text-body-medium text-on-surface-variant">Пока нет тетрадей. Начните с названия первой тетради выше.</div>
        <ul v-else ref="list" class="divide-y divide-outline-variant overflow-hidden rounded-md border border-outline-variant">
          <WorkbookRow v-for="w in workbooks" :key="w.id" :workbook="w" />
        </ul>
      </section>

      <section aria-labelledby="students-title">
        <div class="mb-3 flex items-baseline justify-between gap-3 px-1">
          <h2 id="students-title" class="text-title-large text-on-surface">Ученики</h2>
          <span class="text-label-large text-on-surface-variant">{{ students.length }}</span>
        </div>
        <div v-if="!students.length" class="rounded-md border border-dashed border-outline-variant px-6 py-12 text-center text-body-medium text-on-surface-variant">Учеников пока нет. Добавьте их в режиме занятия опубликованной тетради.</div>
        <ul v-else class="divide-y divide-outline-variant overflow-hidden rounded-md border border-outline-variant bg-surface-container-lowest">
          <li v-for="s in students" :key="s.id" class="student-identity row gap-1 pr-2" :style="studentStyle(s.color, s.id)">
            <NuxtLink :to="`/t/${s.workbookId}?student=${s.id}`" class="row-link flex min-h-16 min-w-0 flex-1 items-center gap-3 py-2 pr-2 pl-4">
              <span class="relative shrink-0">
                <span class="student-avatar grid size-10 place-items-center rounded-full text-title-small font-medium">{{ initials(s.alias) }}</span>
                <span v-if="s.online" class="absolute -right-0.5 -bottom-0.5 size-3 rounded-full bg-success ring-2 ring-surface-container-lowest" role="img" aria-label="В сети" />
              </span>
              <span class="min-w-0 flex-1">
                <span class="flex min-w-0 items-center gap-2">
                  <span class="truncate text-body-large text-on-surface">{{ s.alias }}</span>
                  <span v-if="s.homeworkPending" class="tag bg-tertiary-container text-on-tertiary-container" :title="`Невыполненных заданий в ДЗ: ${s.homeworkPending}`">ДЗ {{ s.homeworkPending }}</span>
                </span>
                <span class="flex min-w-0 items-center gap-1.5 text-body-medium text-on-surface-variant">
                  <WorkbookIcon :src="s.workbookIcon" size="sm" class="!size-4" />
                  <span class="truncate">{{ s.workbookTitle }}</span>
                </span>
              </span>
              <span class="shrink-0 text-right">
                <span class="block text-label-large text-on-surface" title="Выполнено упражнений">{{ s.progress }}%</span>
                <span class="block text-label-small text-on-surface-variant" :title="activityTitle(s.lastActiveAt)">{{ activityLabel(s.lastActiveAt, now) }}</span>
              </span>
            </NuxtLink>
            <button type="button" class="icon-btn" :title="copied === s.id ? 'Ссылка скопирована' : 'Скопировать ссылку ученика'" :aria-label="`Скопировать ссылку: ${s.alias}`" @click="copy(studentLink(s.linkCode, origin), s.id)">
              <MaterialIcon :name="copied === s.id ? 'check' : 'link'" />
            </button>
          </li>
        </ul>
      </section>
    </main>
  </div>
</template>
