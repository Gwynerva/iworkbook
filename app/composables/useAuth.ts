export interface AuthStatus {
  setupDone: boolean
  teacher: boolean
  teacherName: string
  siteIconUrl: string | null
}

export function useAuth() {
  const status = useState<AuthStatus | null>('auth', () => null)

  async function refresh() {
    status.value = await $fetch<AuthStatus>('/api/auth/status')
    return status.value
  }

  const { attempt } = useApi()
  async function logout() {
    if (!(await attempt(async () => { await $fetch('/api/auth/logout', { method: 'POST' }); return true }))) return
    await refresh()
    await navigateTo('/login')
  }

  return { status, refresh, logout }
}
