/** Перезагружает favicon после смены иконки сайта (сам файл отдаёт /favicon.png). */
export function refreshFavicon() {
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
  if (link) link.href = `/favicon.png?v=${Date.now()}`
}
