import tailwindcss from '@tailwindcss/vite'
import { ACCENTS } from './shared/accents.generated'

export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  // Весь интерфейс — SPA: проще с WebSocket и drag&drop, сервер отдаёт только API.
  ssr: false,
  // Пока SPA запускается — крупный бледный индикатор загрузки (тот же рисунок, что у UiSpinner)
  spaLoadingTemplate: 'spa-loading-template.html',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
  },
  app: {
    head: {
      htmlAttrs: { lang: 'ru' },
      title: 'Рабочие тетради',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'color-scheme', content: 'light dark' },
      ],
      link: [{ rel: 'icon', href: '/favicon.png', key: 'site-favicon', id: 'site-favicon' }],
      // Тема и акцент ставятся синхронно в <head> до первой отрисовки: нет ни белого кадра при тёмной теме,
      // ни мигания «чужим» цветом. Новому посетителю акцент выдаётся случайно и запоминается в браузере.
      // Фон первого кадра — --md-surface выбранной схемы (shared/accents.generated.ts).
      style: [
        {
          key: 'theme-boot',
          tagPriority: 'critical',
          innerHTML: 'html{background:var(--md-surface,var(--boot-bg,#fcf8ff));color-scheme:light}html.dark{color-scheme:dark}',
        },
      ],
      script: [
        {
          key: 'theme-boot',
          tagPriority: 'critical',
          tagPosition: 'head',
          innerHTML:
            "(function(){var d=document.documentElement,m='system',a=null,A=" + JSON.stringify(Object.fromEntries(ACCENTS.map((x) => [x.id, [x.bootLight, x.bootDark, x.bootPrimaryLight, x.bootPrimaryDark]]))) + ";" +
            "try{m=localStorage.getItem('color-mode')||'system';a=localStorage.getItem('accent')}catch(e){}" +
            "if(!A[a]){var k=Object.keys(A);a=k[Math.floor(Math.random()*k.length)];try{localStorage.setItem('accent',a)}catch(e){}}" +
            "var dark=m==='dark'||(m!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);" +
            "d.classList.add(dark?'dark':'light');d.dataset.colorMode=m;d.dataset.accent=a;" +
            "d.style.setProperty('--boot-bg',A[a][dark?1:0]);d.style.setProperty('--boot-primary',A[a][dark?3:2])})()",
        },
      ],
    },
  },
  runtimeConfig: {
    // Переопределяется переменными окружения NUXT_DATA_DIR, NUXT_SETUP_CODE
    dataDir: './data',
    setupCode: '',
  },
  nitro: {
    experimental: { websocket: true },
  },
})
