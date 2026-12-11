const defaultApiBase = import.meta.env.DEV ? '' : 'https://fleet-api.electrie.in'
const API_BASE = (import.meta.env.VITE_AUTH_API_BASE_URL || defaultApiBase).replace(/\/$/, '')

const getApiData = async (path) => {
  const response = await fetch(`${API_BASE}/api${path}`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `Fleet API request failed (${response.status})`)
  }
  return body.data
}

export async function fetchHistoricalLocations(deviceId, startTime, endTime) {
  const query = new URLSearchParams()
  if (startTime) query.set('from', startTime)
  if (endTime) query.set('to', endTime)
  const suffix = query.size ? `?${query}` : ''
  try {
    return await getApiData(`/vehicles/${encodeURIComponent(deviceId)}/locations${suffix}`) || []
  } catch (error) {
    console.warn('[Fleet API] Locations request failed:', error.message)
    return []
  }
}

export async function fetchTimelineDetailsByIMEI(imei, limit = 10) {
  try {
    const data = await getApiData(`/vehicles/${encodeURIComponent(imei)}/timeline`)
    return (data?.timelineEvents || []).slice(0, limit)
  } catch (error) {
    console.warn('[Fleet API] Timeline request failed:', error.message)
    return []
  }
}
