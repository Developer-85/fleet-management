import { createContext, useContext, useMemo, useState, useCallback, useRef, useEffect } from 'react'
import { authApi } from '../services/auth'
import { vehiclesApi } from '../services/vehicles'
import { geofencesApi } from '../services/geofences'
import { normalizeAdminUser } from '../data/admins'

const FleetContext = createContext(null)

export const TIMEZONE_OPTIONS = [
  { value: 'IST (GMT+5:30)', label: 'IST (GMT+5:30) - India', iana: 'Asia/Kolkata', short: 'IST' },
  { value: 'London (GMT/BST)', label: 'London / UK (GMT/BST)', iana: 'Europe/London', short: 'London' },
  { value: 'Spain (CET/CEST)', label: 'Madrid / Spain (CET/CEST - GMT+1)', iana: 'Europe/Madrid', short: 'Spain' },
  { value: 'UTC', label: 'UTC (GMT+0) - Universal Time', iana: 'UTC', short: 'UTC' },
  { value: 'EST (GMT-5)', label: 'New York / EST (GMT-5)', iana: 'America/New_York', short: 'EST' },
  { value: 'PST (GMT-8)', label: 'Los Angeles / PST (GMT-8)', iana: 'America/Los_Angeles', short: 'PST' },
  { value: 'Dubai (GST+4)', label: 'Dubai / GST (GMT+4)', iana: 'Asia/Dubai', short: 'Dubai' },
  { value: 'Singapore (SGT+8)', label: 'Singapore / SGT (GMT+8)', iana: 'Asia/Singapore', short: 'Singapore' },
  { value: 'Tokyo (JST+9)', label: 'Tokyo / JST (GMT+9)', iana: 'Asia/Tokyo', short: 'Tokyo' },
]

export const TIMEZONE_MAP = {
  'IST (GMT+5:30)': 'Asia/Kolkata',
  'Asia/Kolkata': 'Asia/Kolkata',
  'London (GMT/BST)': 'Europe/London',
  'London / UK (GMT/BST)': 'Europe/London',
  'Europe/London': 'Europe/London',
  'London': 'Europe/London',
  'Spain (CET/CEST)': 'Europe/Madrid',
  'Madrid / Spain (CET/CEST - GMT+1)': 'Europe/Madrid',
  'Europe/Madrid': 'Europe/Madrid',
  'Spain': 'Europe/Madrid',
  'Madrid': 'Europe/Madrid',
  'UTC': 'UTC',
  'EST (GMT-5)': 'America/New_York',
  'New York / EST (GMT-5)': 'America/New_York',
  'America/New_York': 'America/New_York',
  'PST (GMT-8)': 'America/Los_Angeles',
  'Los Angeles / PST (GMT-8)': 'America/Los_Angeles',
  'America/Los_Angeles': 'America/Los_Angeles',
  'Dubai (GST+4)': 'Asia/Dubai',
  'Dubai / GST (GMT+4)': 'Asia/Dubai',
  'Asia/Dubai': 'Asia/Dubai',
  'Singapore (SGT+8)': 'Asia/Singapore',
  'Singapore / SGT (GMT+8)': 'Asia/Singapore',
  'Asia/Singapore': 'Asia/Singapore',
  'Tokyo (JST+9)': 'Asia/Tokyo',
  'Tokyo / JST (GMT+9)': 'Asia/Tokyo',
  'Asia/Tokyo': 'Asia/Tokyo',
}

export function getTimezoneIana(tzValue) {
  if (!tzValue) return 'Asia/Kolkata'
  if (TIMEZONE_MAP[tzValue]) return TIMEZONE_MAP[tzValue]
  for (const [k, v] of Object.entries(TIMEZONE_MAP)) {
    if (tzValue.toLowerCase().includes(k.toLowerCase())) return v
  }
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tzValue })
    return tzValue
  } catch {
    return 'Asia/Kolkata'
  }
}

export function getTimezoneShort(tzValue) {
  const iana = getTimezoneIana(tzValue)
  const match = TIMEZONE_OPTIONS.find((t) => t.iana === iana)
  return match?.short || (tzValue ? tzValue.split(' ')[0] : 'IST')
}

const DEFAULT_SETTINGS = {
  orgName: 'Acme Logistics Pvt. Ltd.',
  region: 'India - West & South',
  defaultCityHub: 'Pune Depot',
  mapStyle: 'Dark Mode',
  unitSystem: 'Metric',
  speedUnit: 'km/h',
  distanceUnit: 'kilometers',
  tempUnit: 'Celsius',
  timezone: 'IST (GMT+5:30)',
  refreshInterval: '10s',
  overspeed: 80,
  lowBattery: 15,
  highBatteryTemp: 45,
  geofenceEntry: true,
  geofenceExit: true,
  channels: {
    email: true,
    sms: false,
    push: true,
  },
}



export function FleetProvider({ children }) {
  const [vehicles, setVehicles] = useState([])
  const [vehiclesLoading, setVehiclesLoading] = useState(false)
  const [vehiclesError, setVehiclesError] = useState('')
  const [archivedVehicles, setArchivedVehicles] = useState([])
  const [archivedLoading, setArchivedLoading] = useState(false)
  const [archivedError, setArchivedError] = useState('')

  const [alerts, setAlerts] = useState([])
  const [notifications, setNotifications] = useState([])
  const [admins, setAdmins] = useState([])
  const [geofences, setGeofences] = useState([])
  const [geofencesLoading, setGeofencesLoading] = useState(false)
  const [geofencesError, setGeofencesError] = useState('')
  const [settings, setSettings] = useState(() => {
    try {
      const val = localStorage.getItem('fc_settings')
      if (val) return JSON.parse(val)
    } catch (_e) {}
    return DEFAULT_SETTINGS
  })

  // Local state for active firmware updates: { [vehicleId]: progressPercent }

  const [statusFilter, setStatusFilter] = useState('all')
  const [hubFilter, setHubFilter] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [batteryFilter, setBatteryFilter] = useState('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedVehicleId, setSelectedVehicleId] = useState(null)
  const [isSearchOpen, setIsSearchOpen] = useState(false)
  const [isAddVehicleOpen, setIsAddVehicleOpen] = useState(false)

  // Global keyboard shortcut for Search (Cmd+K / Ctrl+K / slash)
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Cmd+K or Ctrl+K
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setIsSearchOpen((prev) => !prev)
        return
      }
      // Slash key '/' when not focused on an input/textarea
      if (
        e.key === '/' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) &&
        !isSearchOpen
      ) {
        e.preventDefault()
        setIsSearchOpen(true)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isSearchOpen])

  const [toast, setToast] = useState(null)
  const toastTimer = useRef(null)

  const showToast = useCallback((message) => {
    setToast(message)
    clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), 2600)
  }, [])

  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [currentUser, setCurrentUser] = useState(null)
  const [permissions, setPermissions] = useState(null)

  const hasPermission = useCallback((permission) => {
    if (!currentUser) return false
    if (Array.isArray(permissions)) return permissions.includes(permission)
    // Fallback while /api/permissions/me is loading
    const role = currentUser.role
    if (role === 'super_admin') return true
    if (role === 'admin') {
      return [
        'dashboard:read', 'vehicles:read', 'vehicles:update', 'vehicles:export',
        'telemetry:read', 'devices:read', 'geofences:read', 'geofences:update',
        'alerts:read', 'alerts:dismiss', 'esg:read', 'users:create', 'users:read', 'settings:read',
      ].includes(permission)
    }
    if (role === 'operator') {
      return [
        'dashboard:read', 'vehicles:read', 'vehicles:export', 'telemetry:read',
        'devices:read', 'geofences:read', 'alerts:read', 'esg:read',
      ].includes(permission)
    }
    return false
  }, [currentUser, permissions])

  useEffect(() => {
    if (!isAuthenticated) {
      setPermissions(null)
      return
    }
    let active = true
    authApi.permissions()
      .then(({ data }) => { if (active) setPermissions(Array.isArray(data?.permissions) ? data.permissions : []) })
      .catch(() => { if (active) setPermissions(null) })
    return () => { active = false }
  }, [isAuthenticated])

  const refreshVehicles = useCallback(async () => {
    if (!isAuthenticated) return []
    setVehiclesLoading(true)
    setVehiclesError('')
    try {
      const data = await vehiclesApi.list()
      setVehicles(data)
      return data
    } catch (error) {
      setVehiclesError(error.message || 'Unable to load vehicles')
      throw error
    } finally {
      setVehiclesLoading(false)
    }
  }, [isAuthenticated])

  const refreshArchivedVehicles = useCallback(async () => {
    if (!isAuthenticated || !hasPermission('vehicles:archive')) {
      setArchivedVehicles([])
      return []
    }
    setArchivedLoading(true)
    setArchivedError('')
    try {
      const data = await vehiclesApi.listArchived()
      setArchivedVehicles(data)
      return data
    } catch (error) {
      setArchivedError(error.message || 'Unable to load archived vehicles')
      throw error
    } finally {
      setArchivedLoading(false)
    }
  }, [isAuthenticated, hasPermission])

  useEffect(() => {
    if (!isAuthenticated) {
      setVehicles([])
      setArchivedVehicles([])
      return
    }
    refreshVehicles().catch(() => {})
  }, [isAuthenticated, refreshVehicles])

  const refreshGeofences = useCallback(async () => {
    if (!isAuthenticated) return
    setGeofencesLoading(true)
    setGeofencesError('')
    try {
      const data = await geofencesApi.list()
      setGeofences(data)
      return data
    } catch (error) {
      setGeofencesError(error.message || 'Unable to load geofences')
      throw error
    } finally {
      setGeofencesLoading(false)
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated) {
      setGeofences([])
      return
    }
    refreshGeofences().catch(() => {})
  }, [isAuthenticated, refreshGeofences])

  useEffect(() => {
    let active = true
    authApi.me()
      .then(({ data }) => { if (active) { setCurrentUser(data); setIsAuthenticated(Boolean(data)) } })
      .catch(() => { if (active) { setCurrentUser(null); setIsAuthenticated(false) } })
      .finally(() => { if (active) setAuthLoading(false) })
    return () => { active = false }
  }, [])

  const login = useCallback(async (email, password) => {
    const { data } = await authApi.login(email, password)
    setCurrentUser(data)
    setIsAuthenticated(true)
    showToast(`Welcome, ${data.name}`)
    return data
  }, [showToast])

  const logout = useCallback(async () => {
    try { await authApi.logout() } catch { /* Clear the local session even if the server is unavailable. */ } finally {
      setCurrentUser(null)
      setIsAuthenticated(false)
      showToast('You have been signed out')
    }
  }, [showToast])

  useEffect(() => {
    localStorage.setItem('fc_settings', JSON.stringify(settings))
  }, [settings])

  const resetVehicleFilters = useCallback(() => {
    setStatusFilter('all')
    setHubFilter('all')
    setTypeFilter('all')
    setBatteryFilter('all')
    setSearchQuery('')
  }, [])

  const filteredVehicles = useMemo(() => {
    if (!Array.isArray(vehicles)) return []
    const q = (searchQuery || '').trim().toLowerCase()
    const hubTarget = (hubFilter || 'all').trim().toLowerCase()
    const typeTarget = (typeFilter || 'all').trim().toLowerCase()
    return vehicles.filter((v) => {
      if (!v) return false
      const vStatus = (v.status || '').toLowerCase()
      const filterTarget = (statusFilter || 'all').toLowerCase()
      const matchesFilter = filterTarget === 'all' || vStatus === filterTarget

      const matchesHub =
        hubTarget === 'all' ||
        [v.customerHubName, v.location, v.hubId, v.city]
          .filter(Boolean)
          .some((val) => String(val).trim().toLowerCase() === hubTarget)

      const matchesType =
        typeTarget === 'all' ||
        String(v.type || v.assetType || '').trim().toLowerCase() === typeTarget

      const batt = Number(v.battery)
      const matchesBattery =
        batteryFilter === 'all' ||
        (batteryFilter === 'low' && Number.isFinite(batt) && batt <= 20) ||
        (batteryFilter === 'medium' && Number.isFinite(batt) && batt > 20 && batt <= 50) ||
        (batteryFilter === 'healthy' && Number.isFinite(batt) && batt > 50)

      const matchesSearch =
        !q ||
        (v.name && String(v.name).toLowerCase().includes(q)) ||
        (v.plate && String(v.plate).toLowerCase().includes(q)) ||
        (v.deviceId && String(v.deviceId).toLowerCase().includes(q)) ||
        (v.model && String(v.model).toLowerCase().includes(q)) ||
        (v.driver && String(v.driver).toLowerCase().includes(q)) ||
        (v.location && String(v.location).toLowerCase().includes(q)) ||
        (v.customerHubName && String(v.customerHubName).toLowerCase().includes(q))
      return matchesFilter && matchesHub && matchesType && matchesBattery && matchesSearch
    })
  }, [vehicles, statusFilter, hubFilter, typeFilter, batteryFilter, searchQuery])

  const stats = useMemo(() => {
    const total = vehicles.length
    const online = vehicles.filter((v) => v.status === 'online').length
    const idle = vehicles.filter((v) => v.status === 'idle').length
    const critical = vehicles.filter((v) => v.status === 'alert').length
    const unread = notifications.filter((n) => !n.read).length
    return { total, online, idle, critical, unread }
  }, [vehicles, notifications])

  const selectedVehicle = useMemo(
    () => vehicles.find((v) => v.id === selectedVehicleId) || null,
    [vehicles, selectedVehicleId],
  )

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  )

  // ── Timezone Resolution & Helpers ─────────────────────────────────────────
  const timezoneIana = useMemo(() => getTimezoneIana(settings?.timezone), [settings?.timezone])
  const timezoneShort = useMemo(() => getTimezoneShort(settings?.timezone), [settings?.timezone])

  const formatTime = useCallback(
    (date = new Date(), options = {}) => {
      try {
        const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date
        const validDate = isNaN(d?.getTime?.()) ? new Date() : d
        return new Intl.DateTimeFormat('en-GB', {
          timeZone: timezoneIana,
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
          ...options,
        }).format(validDate)
      } catch {
        return new Date().toLocaleTimeString('en-GB')
      }
    },
    [timezoneIana],
  )

  const formatDateTime = useCallback(
    (date = new Date(), options = {}) => {
      try {
        const d = typeof date === 'string' || typeof date === 'number' ? new Date(date) : date
        const validDate = isNaN(d?.getTime?.()) ? new Date() : d
        return new Intl.DateTimeFormat('en-GB', {
          timeZone: timezoneIana,
          day: '2-digit',
          month: 'short',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
          ...options,
        }).format(validDate)
      } catch {
        return new Date().toLocaleString('en-GB')
      }
    },
    [timezoneIana],
  )

  // ── Settings Updates ──────────────────────────────────────────────────────
  const updateSettings = useCallback((updates) => {
    setSettings((prev) => ({ ...prev, ...updates }))
  }, [])

  const addVehicle = useCallback((vehicleData) => {
    const newId = `V-${Math.floor(100 + Math.random() * 900)}`
    const newVehicle = {
      id: newId,
      deviceId: `IOT-${Math.floor(10000 + Math.random() * 90000)}`,
      firmware: '2.4.1',
      lastSeen: 'Just now',
      health: vehicleData.battery,
      totalRangeKm: vehicleData.totalRangeKm ?? vehicleData.rangeKm ?? 80,
      batteryTempC: 30,
      voltageV: 350,
      currentA: 0,
      odometerKm: 0,
      locked: false,
      signal: 4,
      speed: 0,
      lat: vehicleData.lat || 20.5937,
      lon: vehicleData.lon || 78.9629,
      ...vehicleData,
    }
    setVehicles((prev) => [newVehicle, ...prev])
    showToast(`${newVehicle.name} added to fleet`)
    return newVehicle
  }, [showToast])

  const addMultipleVehicles = useCallback((vehiclesList) => {
    if (!Array.isArray(vehiclesList) || vehiclesList.length === 0) return []
    const newVehicles = vehiclesList.map((vehicleData, index) => {
      const newId = `V-${Math.floor(100 + Math.random() * 899) + 100}${index > 0 ? index : ''}`
      const numBattery = Number(vehicleData.battery) || (vehicleData.battery === 0 ? 0 : 100)
      const numRange = Number(vehicleData.rangeKm) || (vehicleData.rangeKm === 0 ? 0 : 80)
      return {
        id: vehicleData.id || newId,
        name: vehicleData.name || `Vehicle ${newId}`,
        plate: vehicleData.plate || `IN-${Math.floor(1000 + Math.random() * 9000)}`,
        model: vehicleData.model || 'Standard EV',
        type: vehicleData.type || '4 Wheeler',
        driver: vehicleData.driver || 'Unassigned',
        status: vehicleData.status || 'online',
        deviceId: vehicleData.deviceId || `IOT-${Math.floor(10000 + Math.random() * 90000)}`,
        firmware: vehicleData.firmware || '2.4.1',
        lastSeen: vehicleData.lastSeen || 'Just now',
        battery: numBattery,
        health: vehicleData.health !== undefined ? Number(vehicleData.health) : numBattery,
        rangeKm: numRange,
        totalRangeKm: vehicleData.totalRangeKm !== undefined ? Number(vehicleData.totalRangeKm) : numRange,
        location: vehicleData.location || 'Central Depot',
        batteryTempC: vehicleData.batteryTempC !== undefined ? Number(vehicleData.batteryTempC) : 30,
        voltageV: vehicleData.voltageV !== undefined ? Number(vehicleData.voltageV) : 350,
        currentA: vehicleData.currentA !== undefined ? Number(vehicleData.currentA) : 0,
        odometerKm: vehicleData.odometerKm !== undefined ? Number(vehicleData.odometerKm) : 0,
        locked: vehicleData.locked !== undefined ? Boolean(vehicleData.locked) : false,
        signal: vehicleData.signal !== undefined ? Number(vehicleData.signal) : 4,
        speed: vehicleData.speed !== undefined ? Number(vehicleData.speed) : 0,
        lat: vehicleData.lat !== undefined ? Number(vehicleData.lat) : 20.5937,
        lon: vehicleData.lon !== undefined ? Number(vehicleData.lon) : 78.9629,
        ...vehicleData,
      }
    })
    setVehicles((prev) => [...newVehicles, ...prev])
    showToast(`Successfully added ${newVehicles.length} vehicles to fleet`)
    return newVehicles
  }, [showToast])

  const updateVehicle = useCallback(async (id, updates) => {
    const result = await vehiclesApi.update(id, updates)
    const updatedVehicle = result?.data || result?.vehicle || result
    setVehicles((prev) => prev.map((v) => (v.id === id ? { ...v, ...updatedVehicle } : v)))
    return {
      data: updatedVehicle,
      updatedFields: result?.updatedFields || [],
      skippedBatteryFlowFields: result?.skippedBatteryFlowFields || [],
    }
  }, [])

  const archiveVehicle = useCallback(async (id) => {
    const v = vehicles.find((v) => v.id === id)
    try {
      const res = await vehiclesApi.archive(id)
      setVehicles((prev) => prev.filter((item) => item.id !== id))
      setSelectedVehicleId(null)
      if (hasPermission('vehicles:archive')) {
        refreshArchivedVehicles().catch(() => {})
      }
      showToast(res?.message || `${v?.name || 'Vehicle'} archived from fleet roster`)
      return true
    } catch (error) {
      showToast(error.message || 'Unable to archive vehicle')
      return false
    }
  }, [vehicles, hasPermission, refreshArchivedVehicles, showToast])

  const restoreVehicle = useCallback(async (id) => {
    const target = archivedVehicles.find((v) => v.id === id)
    try {
      const res = await vehiclesApi.restore(id)
      setArchivedVehicles((prev) => prev.filter((item) => item.id !== id))
      await refreshVehicles().catch(() => {})
      showToast(res?.message || `${target?.name || 'Vehicle'} restored to active fleet`)
      return true
    } catch (error) {
      showToast(error.message || 'Unable to restore vehicle')
      return false
    }
  }, [archivedVehicles, refreshVehicles, showToast])

  const previewBulkVehicles = useCallback(async (payload) => {
    try {
      return await vehiclesApi.previewBulk(payload)
    } catch (error) {
      showToast(error.message || 'Unable to preview bulk vehicle update')
      throw error
    }
  }, [showToast])

  const applyBulkVehicles = useCallback(async (payload) => {
    try {
      const res = await vehiclesApi.bulkUpdate(payload)
      await refreshVehicles().catch(() => {})
      const updatedCount = res?.updatedCount ?? 0
      showToast(`Updated ${updatedCount} vehicle${updatedCount === 1 ? '' : 's'} in fleet`)
      return res
    } catch (error) {
      showToast(error.message || 'Unable to apply bulk vehicle update')
      throw error
    }
  }, [refreshVehicles, showToast])

  // ── Admin CRUD ────────────────────────────────────────────────────────────
  const addAdmin = useCallback(async (adminData) => {
    try {
      const response = await authApi.createAdmin(adminData)
      const created = normalizeAdminUser(response.data)
      setAdmins((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)))
      showToast(response.message || `${created.name} added as ${created.role}`)
      return created
    } catch (error) {
      showToast(error.message || 'Unable to create member')
      throw error
    }
  }, [showToast])

  const updateAdmin = useCallback(async (id, updates) => {
    try {
      const response = await authApi.updateAdmin(id, updates)
      const updated = normalizeAdminUser(response.data)
      setAdmins((prev) =>
        prev.map((a) => (a.id === String(id) ? updated : a)).sort((a, b) => a.name.localeCompare(b.name))
      )
      setCurrentUser((prev) => (prev && String(prev.id) === String(id) ? response.data : prev))
      showToast('Member updated successfully')
      return updated
    } catch (error) {
      showToast(error.message || 'Unable to update member')
      throw error
    }
  }, [showToast])

  const deleteAdmin = useCallback(async (id) => {
    const target = admins.find((a) => a.id === String(id))
    try {
      const response = await authApi.deleteAdmin(id)
      setAdmins((prev) => prev.filter((a) => a.id !== String(id)))
      showToast(response.message || `${target?.name || 'Member'} removed`)
    } catch (error) {
      showToast(error.message || 'Unable to delete member')
      throw error
    }
  }, [admins, showToast])

  const resetOperatorPassword = useCallback(async (id, password, confirmPassword, sendEmail = true) => {
    try {
      const response = await authApi.resetOperatorPassword(id, password, confirmPassword, sendEmail)
      showToast(
        response.message ||
          (sendEmail ? 'Operator password updated and emailed' : 'Operator password updated')
      )
      return response
    } catch (error) {
      showToast(error.message || 'Unable to reset operator password')
      throw error
    }
  }, [showToast])

  // ── Geofence CRUD ─────────────────────────────────────────────────────────
  const addGeofence = useCallback(async (fenceData) => {
    try {
      const newFence = await geofencesApi.create(fenceData)
      setGeofences((prev) => [newFence, ...prev])
      showToast(`${newFence.name} geofence created`)
      return newFence
    } catch (error) {
      showToast(error.message || 'Unable to create geofence')
      throw error
    }
  }, [showToast])

  const updateGeofence = useCallback(async (id, updates) => {
    try {
      const updatedFence = await geofencesApi.update(id, updates)
      setGeofences((prev) => prev.map((g) => (g.id === id ? updatedFence : g)))
      showToast('Geofence updated successfully')
      return updatedFence
    } catch (error) {
      showToast(error.message || 'Unable to update geofence')
      throw error
    }
  }, [showToast])

  const deleteGeofence = useCallback(async (id) => {
    const fence = geofences.find((g) => g.id === id)
    try {
      await geofencesApi.delete(id)
      setGeofences((prev) => prev.filter((g) => g.id !== id))
      showToast(`${fence?.name || 'Geofence'} removed`)
    } catch (error) {
      showToast(error.message || 'Unable to delete geofence')
      throw error
    }
  }, [geofences, showToast])

  // ── Notifications ─────────────────────────────────────────────────────────
  const markNotificationRead = useCallback((id) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    )
  }, [])

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }, [])

  const deleteNotification = useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id))
  }, [])

  const clearAllNotifications = useCallback(() => {
    setNotifications([])
  }, [])

  // ── Device Commands ───────────────────────────────────────────────────────
  const sendDeviceCommand = useCallback(
    () => showToast('Device commands are not connected to the backend'),
    [showToast],
  )

  const refreshTelemetry = useCallback(async () => {
    if (!isAuthenticated) return
    try {
      const liveVehicles = await vehiclesApi.live()
      setVehicles((current) => {
        const liveById = new Map(liveVehicles.map((vehicle) => [vehicle.id, vehicle]))
        return current.map((vehicle) => ({ ...vehicle, ...(liveById.get(vehicle.id) || {}) }))
      })
    } catch (error) {
      setVehiclesError(error.message || 'Unable to refresh live telemetry')
    }
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated) {
      setPermissions(null)
      return
    }
    let active = true
    authApi.permissions()
      .then(({ data }) => { if (active) setPermissions(Array.isArray(data?.permissions) ? data.permissions : []) })
      .catch(() => { if (active) setPermissions(null) })
    return () => { active = false }
  }, [isAuthenticated])

  useEffect(() => {
    if (!isAuthenticated) return
    let intervalMs = 10000
    if (settings.refreshInterval === 'Real-time') intervalMs = 3000
    else if (settings.refreshInterval === '30s') intervalMs = 30000
    else if (settings.refreshInterval === '1m') intervalMs = 60000
    else if (settings.refreshInterval === 'Manual') return
    const timer = setInterval(refreshTelemetry, intervalMs)
    return () => clearInterval(timer)
  }, [isAuthenticated, settings.refreshInterval, refreshTelemetry])


  const value = {
    vehicles,
    vehiclesLoading,
    vehiclesError,
    refreshVehicles,
    archivedVehicles,
    archivedLoading,
    archivedError,
    refreshArchivedVehicles,
    alerts,
    notifications,
    admins,
    setAdmins,
    geofences,
    geofencesLoading,
    geofencesError,
    refreshGeofences,
    settings,
    updatingVehicles: {},
    filteredVehicles,
    stats,
    statusFilter,
    setStatusFilter,
    hubFilter,
    setHubFilter,
    typeFilter,
    setTypeFilter,
    batteryFilter,
    setBatteryFilter,
    resetVehicleFilters,
    searchQuery,
    setSearchQuery,
    isSearchOpen,
    setIsSearchOpen,
    isAddVehicleOpen,
    setIsAddVehicleOpen,
    selectedVehicleId,
    setSelectedVehicleId,
    selectedVehicle,
    toast,
    showToast,
    unreadCount,
    // Vehicle CRUD
    addVehicle,
    addMultipleVehicles,
    updateVehicle,
    archiveVehicle,
    deleteVehicle: archiveVehicle,
    restoreVehicle,
    previewBulkVehicles,
    applyBulkVehicles,
    // Admin CRUD
    addAdmin,
    updateAdmin,
    deleteAdmin,
    resetOperatorPassword,
    // Geofence CRUD
    addGeofence,
    updateGeofence,
    deleteGeofence,
    // Notifications
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearAllNotifications,
    // Auth
    isAuthenticated,
    authLoading,
    currentUser,
    permissions,
    hasPermission,
    login,
    logout,
    // Telemetry Refresh
    refreshTelemetry,
    // Commands
    sendDeviceCommand,
    updateSettings,
    // Timezone utilities
    timezoneIana,
    timezoneShort,
    timezones: TIMEZONE_OPTIONS,
    formatTime,
    formatDateTime,
  }

  return <FleetContext.Provider value={value}>{children}</FleetContext.Provider>
}

export function useFleet() {
  const ctx = useContext(FleetContext)
  if (!ctx) throw new Error('useFleet must be used within a FleetProvider')
  return ctx
}
