const defaultApiBase = import.meta.env.DEV ? '' : 'https://fleet-api.electrie.in'
const API_BASE = (import.meta.env.VITE_AUTH_API_BASE_URL || defaultApiBase).replace(/\/$/, '')

const ESG_CACHE_TTL_MS = 5 * 60 * 1000
const esgReportCache = new Map()

export function getCachedEsgReport({ period = '3m', depot = 'all' } = {}) {
  const entry = esgReportCache.get(`${period}|${depot}`)
  if (!entry) return null
  return { data: entry.data, isFresh: entry.expiresAt > Date.now() }
}

export async function getEsgReport({ period = '3m', depot = 'all', signal } = {}) {
  const cacheKey = `${period}|${depot}`
  const query = new URLSearchParams({ period, depot })
  const response = await fetch(`${API_BASE}/api/esg/report?${query}`, {
    credentials: 'include',
    signal,
    headers: { Accept: 'application/json' },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `ESG report request failed (${response.status})`)
  }
  esgReportCache.set(cacheKey, { data: body.data, expiresAt: Date.now() + ESG_CACHE_TTL_MS })
  return body.data
}
