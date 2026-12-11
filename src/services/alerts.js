const defaultApiBase = import.meta.env.DEV ? '' : 'https://fleet-api.electrie.in'
const API_BASE = (import.meta.env.VITE_AUTH_API_BASE_URL || defaultApiBase).replace(/\/$/, '')

export async function listAlerts({ limit = 500, signal } = {}) {
  const response = await fetch(`${API_BASE}/api/alerts?limit=${encodeURIComponent(limit)}`, {
    credentials: 'include', signal, headers: { Accept: 'application/json' },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) throw new Error(body.message || `Alerts request failed (${response.status})`)
  return body.data || []
}

export function subscribeToAlerts({ onSnapshot, onNewAlert, onError }) {
  const stream = new EventSource(`${API_BASE}/api/alerts/stream`, { withCredentials: true })
  const parse = (event, handler) => {
    try { handler?.(JSON.parse(event.data)) }
    catch { onError?.(new Error('Invalid alert stream response')) }
  }
  stream.addEventListener('snapshot', (event) => parse(event, onSnapshot))
  stream.addEventListener('new_alert', (event) => parse(event, onNewAlert))
  stream.onopen = () => onError?.(null)
  stream.onerror = () => onError?.(new Error('Live alert connection interrupted'))
  return () => stream.close()
}
