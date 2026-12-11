const defaultApiBase = import.meta.env.DEV ? '' : 'https://fleet-api.electrie.in'
const API_BASE = (import.meta.env.VITE_AUTH_API_BASE_URL || defaultApiBase).replace(/\/$/, '')

async function request(path = '', options = {}) {
  const response = await fetch(`${API_BASE}/api/geofences${path}`, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `Geofence request failed (${response.status})`)
  }
  return body
}

export const geofencesApi = {
  list: async () => (await request()).data || [],
  create: async (data) => (await request('', { method: 'POST', body: JSON.stringify(data) })).data,
  update: async (id, data) => (await request(`/${encodeURIComponent(id)}`, {
    method: 'PATCH', body: JSON.stringify(data),
  })).data,
  delete: (id) => request(`/${encodeURIComponent(id)}`, { method: 'DELETE' }),
}
