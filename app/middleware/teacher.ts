export default defineNuxtRouteMiddleware(async () => {
  const { status, refresh } = useAuth()
  const s = status.value ?? (await refresh())
  if (!s.teacher) return navigateTo('/login')
})
