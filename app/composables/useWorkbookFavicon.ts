export function useWorkbookFavicon(icon: () => string | null | undefined) {
  useHead(() => {
    const url = icon()
    return { link: url ? [{ key: 'site-favicon', id: 'site-favicon', rel: 'icon', type: 'image/png', href: '/favicon.png?icon=' + encodeURIComponent(url.split('/').pop()!) }] : [] }
  })
}
