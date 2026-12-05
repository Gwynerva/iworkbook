<script setup lang="ts">
const { status, refresh } = useAuth()
const s = status.value ?? (await refresh())
if (s.teacher) await navigateTo('/')

const setupMode = computed(() => !status.value?.setupDone)
useHead({ title: () => pageTitle(setupMode.value ? 'Первый запуск' : 'Вход учителя', 'Рабочие тетради') })
const code = ref('')
const name = ref('')
const password = ref('')
const password2 = ref('')
const error = ref('')
const busy = ref(false)

async function submit() {
  error.value = ''
  if (setupMode.value && password.value !== password2.value) {
    error.value = 'Пароли не совпадают'
    return
  }
  busy.value = true
  try {
    if (setupMode.value) {
      await $fetch('/api/auth/setup', { method: 'POST', body: { code: code.value, name: name.value, password: password.value } })
    } else {
      await $fetch('/api/auth/login', { method: 'POST', body: { password: password.value } })
    }
    await refresh()
    await navigateTo('/')
  } catch (e) {
    error.value = errorText(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <main class="relative grid min-h-screen overflow-hidden bg-surface lg:grid-cols-2">
    <div class="absolute right-4 top-4 z-10"><DisplaySettings /></div>
    <section class="hidden flex-col justify-between bg-primary-container px-10 py-12 text-on-primary-container lg:flex xl:px-20">
      <div class="flex items-center gap-3 text-title-medium font-medium">
        <WorkbookIcon :src="status?.siteIconUrl" fallback="site" size="lg" />
        Рабочие тетради
      </div>
      <div class="max-w-xl">
        <span class="mb-6 inline-flex h-8 items-center rounded-sm border border-on-primary-container/40 px-3 text-label-large">Пространство для занятий</span>
        <h1 class="text-display-small font-medium xl:text-[3.5rem] xl:leading-[4rem]">Уроки, в которых удобно работать вместе.</h1>
        <p class="mt-6 max-w-md text-body-large opacity-90">Создавайте интерактивные тетради, ведите занятия и следите за прогрессом учеников в одном месте.</p>
      </div>
      <p class="text-body-medium opacity-90">Всё нужное для урока — под рукой.</p>
    </section>

    <section class="flex items-center justify-center px-4 py-20 sm:px-10 lg:py-12">
      <form class="w-full max-w-md rounded-xl border border-outline-variant bg-surface-container-low p-6 sm:p-10" @submit.prevent="submit">
        <div class="mb-8">
          <span class="mb-6 inline-flex lg:hidden"><WorkbookIcon :src="status?.siteIconUrl" fallback="site" size="lg" /></span>
          <p class="text-label-large font-medium text-primary">Рабочие тетради</p>
          <h2 class="mt-2 text-headline-small text-on-surface">{{ setupMode ? 'Первый запуск' : 'С возвращением' }}</h2>
          <p class="mt-3 text-body-medium text-on-surface-variant">{{ setupMode ? 'Настройте доступ учителя, чтобы начать работу.' : 'Введите пароль учителя, чтобы открыть тетради и продолжить занятия.' }}</p>
        </div>
        <div class="space-y-4">
          <label v-if="setupMode" class="block">
            <span class="field-label">Код установки</span>
            <input v-model="code" required autocomplete="off" class="input" />
            <span class="mt-1 block px-4 text-body-small text-on-surface-variant">Код указан в файле data/setup-code.txt и в журнале сервера.</span>
          </label>
          <label v-if="setupMode" class="block">
            <span class="field-label">Имя учителя</span>
            <input v-model="name" required maxlength="80" autocomplete="name" placeholder="Например, Анна Иванова" class="input" />
            <span class="mt-1 block px-4 text-body-small text-on-surface-variant">Его увидят ученики рядом с названием тетради.</span>
          </label>
          <label class="block">
            <span class="field-label">{{ setupMode ? 'Новый пароль (от 8 символов)' : 'Пароль' }}</span>
            <input v-model="password" type="password" required :autocomplete="setupMode ? 'new-password' : 'current-password'" class="input" />
          </label>
          <label v-if="setupMode" class="block">
            <span class="field-label">Повторите пароль</span>
            <input v-model="password2" type="password" required autocomplete="new-password" class="input" />
          </label>
          <p v-if="error" role="alert" class="rounded-xs bg-error-container px-4 py-3 text-body-medium text-on-error-container">{{ error }}</p>
          <button :disabled="busy" class="btn-filled mt-4 w-full"><UiSpinner v-if="busy" size="sm" class="[--md-primary:currentColor]" />{{ setupMode ? 'Сохранить и войти' : 'Войти в кабинет' }}</button>
        </div>
      </form>
    </section>
  </main>
</template>
