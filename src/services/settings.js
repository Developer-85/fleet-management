const defaultApiBase = import.meta.env.DEV ? '' : 'https://fleet-api.electrie.in'
const API_BASE = (import.meta.env.VITE_AUTH_API_BASE_URL || defaultApiBase).replace(/\/$/, '')

export async function getOrganizationSettings({ signal } = {}) {
  const response = await fetch(`${API_BASE}/api/settings`, {
    credentials: 'include',
    signal,
    headers: { Accept: 'application/json' },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `Settings request failed (${response.status})`)
  }
  return body.data
}
