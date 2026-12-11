const defaultApiBase = import.meta.env.DEV ? '' : 'https://fleet-api.electrie.in'
const API_BASE = (import.meta.env.VITE_AUTH_API_BASE_URL || defaultApiBase).replace(/\/$/, '')

export async function getTripReport({ from, to, vehicleId, signal }) {
  const query = new URLSearchParams({ from, to })
  if (vehicleId) query.set('vehicleId', vehicleId)

  const response = await fetch(`${API_BASE}/api/reports/trips?${query}`, {
    credentials: 'include',
    signal,
    headers: { Accept: 'application/json' },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `Trip report request failed (${response.status})`)
  }
  return body
}
