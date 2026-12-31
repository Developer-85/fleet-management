const defaultApiBase = import.meta.env.DEV ? '' : 'https://fleet-api.electrie.in'
const API_BASE = (import.meta.env.VITE_AUTH_API_BASE_URL || defaultApiBase).replace(/\/$/, '')

const DASHBOARD_SUMMARY_CACHE_TTL_MS = 60 * 1000
let cachedDashboardSummary = null

export function getCachedDashboardSummary() {
  if (!cachedDashboardSummary) return null
  return {
    data: cachedDashboardSummary.data,
    isFresh: cachedDashboardSummary.expiresAt > Date.now(),
  }
}

export async function getDashboardSummary({ signal } = {}) {
  const response = await fetch(`${API_BASE}/api/dashboard/summary`, {
    credentials: 'include',
    signal,
    headers: { Accept: 'application/json' },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `Dashboard summary request failed (${response.status})`)
  }
  cachedDashboardSummary = { data: body.data, expiresAt: Date.now() + DASHBOARD_SUMMARY_CACHE_TTL_MS }
  return body.data
}

export async function getDashboardLiveStatus({ signal } = {}) {
  const response = await fetch(`${API_BASE}/api/dashboard/live-status`, {
    credentials: 'include',
    signal,
    headers: { Accept: 'application/json' },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `Live vehicle status request failed (${response.status})`)
  }
  return body.data
}

export async function getDashboardHourlyTrips(period = '7d', { hub = 'all', signal } = {}) {
  const params = new URLSearchParams({ period })
  if (hub && hub !== 'all') {
    params.set('hub', hub)
  }
  const response = await fetch(`${API_BASE}/api/dashboard/hourly-trips?${params.toString()}`, {
    credentials: 'include',
    signal,
    headers: { Accept: 'application/json' },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `Hourly trips request failed (${response.status})`)
  }
  return body.data
}
