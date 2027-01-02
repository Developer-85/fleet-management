const defaultApiBase = import.meta.env.DEV ? '' : 'https://fleet-api.electrie.in'
const API_BASE = (import.meta.env.VITE_AUTH_API_BASE_URL || defaultApiBase).replace(/\/$/, '')

async function request(path, options = {}) {
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  const headers = isFormData
    ? { ...options.headers }
    : { 'Content-Type': 'application/json', ...options.headers }
  const response = await fetch(`${API_BASE}/api/vehicles${path}`, {
    ...options,
    credentials: 'include',
    headers,
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `Vehicle request failed (${response.status})`)
  }
  return body
}

export const vehiclesApi = {
  list: async () => (await request('')).data || [],
  listArchived: async () => (await request('/archived')).data || [],
  live: async () => (await request('/live')).data || [],
  locations: async (id, params = {}) => {
    const query = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString()
    const suffix = query ? `?${query}` : ''
    return (await request(`/${encodeURIComponent(id)}/locations${suffix}`)).data || []
  },
  drawerTab: async (id, tab, params = {}) => {
    const query = new URLSearchParams(params).toString()
    const suffix = query ? `?${query}` : ''
    return (await request(`/${encodeURIComponent(id)}/${tab}${suffix}`)).data
  },
  dailyDistance: async (id, { month, period, signal } = {}) => {
    const params = new URLSearchParams()
    if (period === '30d') params.set('period', '30d')
    else if (month) params.set('month', month)
    const suffix = params.toString() ? `?${params.toString()}` : ''
    return (await request(`/${encodeURIComponent(id)}/daily-distance${suffix}`, { signal })).data
  },
  liveTab: async (id) => vehiclesApi.drawerTab(id, 'live-tab'),
  tripsTab: async (id, params) => vehiclesApi.drawerTab(id, 'trips', params),
  hardwareTab: async (id) => vehiclesApi.drawerTab(id, 'hardware'),
  batterySpecsTab: async (id) => vehiclesApi.drawerTab(id, 'battery-specs'),
  chargingTab: async (id, params) => vehiclesApi.drawerTab(id, 'charging', params),
  parkingTab: async (id, params) => vehiclesApi.drawerTab(id, 'parking', params),
  stoppageTab: async (id, params) => vehiclesApi.drawerTab(id, 'stoppage', params),
  complianceTab: async (id) => vehiclesApi.drawerTab(id, 'compliance'),
  passportTab: async (id) => vehiclesApi.drawerTab(id, 'passport'),
  driverTab: async (id) => vehiclesApi.drawerTab(id, 'driver'),
  manageTab: async (id) => vehiclesApi.drawerTab(id, 'manage'),
  previewUpdate: async (id, updates) => request(`/${encodeURIComponent(id)}/preview`, {
    method: 'POST',
    body: updates instanceof FormData ? updates : JSON.stringify(updates),
  }),
  update: async (id, updates) => request(`/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: updates instanceof FormData ? updates : JSON.stringify(updates),
  }),
  previewBulk: async (payload) => request('/bulk/preview', {
    method: 'POST',
    body: payload instanceof FormData ? payload : JSON.stringify(payload),
  }),
  bulkUpdate: async (payload) => request('/bulk', {
    method: 'PATCH',
    body: payload instanceof FormData ? payload : JSON.stringify(payload),
  }),
  archive: async (id) => request(`/${encodeURIComponent(id)}/archive`, { method: 'PATCH' }),
  restore: async (id) => request(`/${encodeURIComponent(id)}/restore`, { method: 'PATCH' }),
  subscribeLive: (id, { onLiveUpdate, onDrawerTabUpdate } = {}) => {
    if (typeof EventSource === 'undefined' || !id) return () => {}
    const source = new EventSource(`${API_BASE}/api/vehicles/${encodeURIComponent(id)}/live/stream`, {
      withCredentials: true,
    })
    const handleLive = (event) => {
      try {
        onLiveUpdate?.(JSON.parse(event.data))
      } catch {}
    }
    const handleTabUpdate = (event) => {
      try {
        onDrawerTabUpdate?.(JSON.parse(event.data))
      } catch {}
    }
    source.addEventListener('vehicle_live_update', handleLive)
    source.addEventListener('drawer_tab_update', handleTabUpdate)
    return () => {
      source.removeEventListener('vehicle_live_update', handleLive)
      source.removeEventListener('drawer_tab_update', handleTabUpdate)
      source.close()
    }
  },
}
