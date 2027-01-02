import { useState, useEffect, useCallback, useRef, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFleet } from '../context/FleetContext'
import { useScrollLock } from '../hooks/useScrollLock'
import { STATUS_META } from '../data/statusMeta'
import { vehiclesApi } from '../services/vehicles'
import { Map, FileText } from './icons'

// Modular Vehicle Drawer subcomponents
import VehicleDrawerHeader from './vehicle-drawer/VehicleDrawerHeader'
import VehicleDrawerTabs, { DRAWER_TABS } from './vehicle-drawer/VehicleDrawerTabs'
import EditVehicleForm from './vehicle-drawer/EditVehicleForm'
import VehicleLeftMap from './vehicle-drawer/VehicleLeftMap'
import LiveTelemetryTab from './vehicle-drawer/tabs/LiveTelemetryTab'
import TripsTab from './vehicle-drawer/tabs/TripsTab'
import DistanceTab from './vehicle-drawer/tabs/DistanceTab'
import HardwareTab from './vehicle-drawer/tabs/HardwareTab'
import BatterySpecsTab from './vehicle-drawer/tabs/BatterySpecsTab'
import PassportTab from './vehicle-drawer/tabs/PassportTab'
import ChargingTab from './vehicle-drawer/tabs/ChargingTab'
import ComplianceDocsTab from './vehicle-drawer/tabs/ComplianceDocsTab'
import ParkingTab from './vehicle-drawer/tabs/ParkingTab'
import StoppageTab from './vehicle-drawer/tabs/StoppageTab'
import DriverContactsTab from './vehicle-drawer/tabs/DriverContactsTab'
import ManageTab from './vehicle-drawer/tabs/ManageTab'

const TAB_API_METHODS = {
  telemetry: 'liveTab', trips: 'tripsTab', hardware: 'hardwareTab',
  charging: 'chargingTab', parking: 'parkingTab', stoppage: 'stoppageTab',
}
const AUTO_REFRESH_TABS = new Set(['parking', 'trips', 'stoppage'])

export default function VehicleDrawer() {
  const {
    selectedVehicle,
    setSelectedVehicleId,
    updateVehicle,
    deleteVehicle,
    settings,
    updatingVehicles,
    refreshTelemetry,
    showToast,
    hasPermission,
  } = useFleet()
  const canUpdateVehicle = hasPermission('vehicles:update')
  const canArchiveVehicle = hasPermission('vehicles:archive')
  const navigate = useNavigate()
  const open = Boolean(selectedVehicle)

  useScrollLock(open)

  // Keep the last-rendered vehicle alive in the DOM so the Leaflet map instance
  // is never destroyed when the drawer closes or the user switches vehicles.
  // The map simply receives updated props and re-centers; no re-init occurs.
  const lastVehicleRef = useRef(null)
  if (selectedVehicle) lastVehicleRef.current = selectedVehicle
  const mountedVehicle = lastVehicleRef.current

  // Drawer Tabs: 'telemetry' | 'trips' | 'hardware' | 'specs' | 'passport' | 'charging' | 'compliance' | 'contacts' | 'parking' | 'manage'
  const [drawerTab, setDrawerTab] = useState('telemetry')
  const [editing, setEditing] = useState(false)
  const [isSavingEdit, setIsSavingEdit] = useState(false)
  const [editForm, setEditForm] = useState({})
  const [confirmDelete, setConfirmDelete] = useState(false)

  // Mobile View Toggle: 'drawer' | 'map'
  const [mobileTab, setMobileTab] = useState('drawer')
  // Left Map Pane toggle: user can close map and keep drawer open
  const [showMap, setShowMap] = useState(true)
  // Active Route Playback trip object
  const [activePlaybackTrip, setActivePlaybackTrip] = useState(null)

  // Drawer tabs fetch and cache their own payload per selected vehicle.
  const [tabData, setTabData] = useState({})
  const [loadingTabs, setLoadingTabs] = useState({})
  const [tabErrors, setTabErrors] = useState({})
  const tabDataRef = useRef(tabData)
  tabDataRef.current = tabData
  const inFlightTabsRef = useRef(new globalThis.Map())
  const tabContentRef = useRef(null)
  const swipeStateRef = useRef(null)
  const drawerTabRef = useRef(drawerTab)
  drawerTabRef.current = drawerTab
  const lastStoppageRefreshRef = useRef(0)

  // Charging Tab States
  const [chargingFilter, setChargingFilter] = useState('today') // 'today' | 'yesterday' | 'calendar'
  const [chargingCustomDate, setChargingCustomDate] = useState('')
  const [expandedSessionId, setExpandedSessionId] = useState(null)
  const dateInputRef = useRef(null)

  const loadDrawerTab = useCallback(async (tab, force = false, { silent = false } = {}) => {
    const vehicleId = selectedVehicle?.id
    const apiMethod = TAB_API_METHODS[tab]
    if (!vehicleId || !apiMethod) return
    const key = `${vehicleId}:${tab}`
    if (!force && tabDataRef.current[key]) return
    if (!force && inFlightTabsRef.current.has(key)) {
      return inFlightTabsRef.current.get(key)
    }

    if (!silent) {
      setLoadingTabs((current) => ({ ...current, [key]: true }))
      setTabErrors((current) => (current[key] ? { ...current, [key]: null } : current))
    }

    const request = vehiclesApi[apiMethod](vehicleId)
      .then((result) => {
        if (tab === 'stoppage') lastStoppageRefreshRef.current = Date.now()
        setTabData((current) => ({ ...current, [key]: result }))
        setTabErrors((current) => (current[key] ? { ...current, [key]: null } : current))
        return result
      })
      .catch((error) => {
        if (!silent) {
          setTabErrors((current) => ({ ...current, [key]: error.message || `Failed to load ${tab} data` }))
        }
      })
      .finally(() => {
        if (inFlightTabsRef.current.get(key) === request) {
          inFlightTabsRef.current.delete(key)
        }
        if (!silent) {
          setLoadingTabs((current) => {
            if (!current[key]) return current
            const next = { ...current }
            delete next[key]
            return next
          })
        }
      })

    inFlightTabsRef.current.set(key, request)
    return request
  }, [selectedVehicle?.id])

  useEffect(() => {
    if (selectedVehicle?.id) {
      setDrawerTab('telemetry')
      setMobileTab('drawer')
      setShowMap(true)
      setActivePlaybackTrip(null)
      // Warm live-tab first, then prefetch charging and parking so tab switches are instant.
      loadDrawerTab('telemetry').then(() => {
        loadDrawerTab('charging')
        loadDrawerTab('parking')
      })
    }
  }, [selectedVehicle?.id, loadDrawerTab])

  useEffect(() => {
    if (!selectedVehicle?.id) return
    const key = `${selectedVehicle.id}:${drawerTab}`
    if (AUTO_REFRESH_TABS.has(drawerTab)) {
      loadDrawerTab(drawerTab, true, { silent: Boolean(tabDataRef.current[key]) })
    } else {
      loadDrawerTab(drawerTab)
    }
  }, [selectedVehicle?.id, drawerTab, loadDrawerTab])

  useEffect(() => {
    const vehicleId = selectedVehicle?.id
    if (!open || !vehicleId) return

    const unsubscribe = vehiclesApi.subscribeLive(vehicleId, {
      onDrawerTabUpdate: (payload) => {
        const tabs = Array.isArray(payload?.tabs) ? payload.tabs : []
        if (tabs.length === 0) return

        const activeTab = drawerTabRef.current
        setTabData((current) => {
          let changed = false
          const next = { ...current }
          for (const tab of tabs) {
            if (tab !== activeTab) {
              const key = `${vehicleId}:${tab}`
              if (key in next) {
                delete next[key]
                changed = true
              }
            }
          }
          return changed ? next : current
        })

        if (tabs.includes(activeTab)) {
          loadDrawerTab(activeTab, true, { silent: true })
        } else if (activeTab === 'telemetry' && tabs.includes('trips')) {
          loadDrawerTab('telemetry', true, { silent: true })
        }
      },
      onLiveUpdate: () => {
        if (drawerTabRef.current === 'stoppage' && Date.now() - lastStoppageRefreshRef.current >= 30_000) {
          loadDrawerTab('stoppage', true, { silent: true })
        }
      },
    })

    return unsubscribe
  }, [open, selectedVehicle?.id, loadDrawerTab])

  useEffect(() => {
    if (!open || !selectedVehicle?.id || !AUTO_REFRESH_TABS.has(drawerTab)) return
    const timer = setInterval(() => {
      loadDrawerTab(drawerTab, true, { silent: true })
    }, 30_000)
    return () => clearInterval(timer)
  }, [open, selectedVehicle?.id, drawerTab, loadDrawerTab])

  const close = () => {
    setSelectedVehicleId(null)
    setEditing(false)
    setConfirmDelete(false)
    setChargingFilter('today')
    setChargingCustomDate('')
    setExpandedSessionId(null)
    setDrawerTab('telemetry')
    setMobileTab('drawer')
    setShowMap(true)
    setActivePlaybackTrip(null)
  }

  const handleCloseMap = () => {
    setShowMap(false)
    setMobileTab('drawer')
  }

  const handleStartPlayback = (trip) => {
    setActivePlaybackTrip(trip)
    setShowMap(true)
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setMobileTab('map')
    }
  }

  const handleStopPlayback = () => {
    setActivePlaybackTrip(null)
  }

  const shouldIgnoreSwipe = (target, boundary) => {
    let el = target instanceof Element ? target : null
    while (el && el !== boundary) {
      const tag = el.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true
      const overflowX = window.getComputedStyle(el).overflowX
      if ((overflowX === 'auto' || overflowX === 'scroll') && el.scrollWidth > el.clientWidth + 1) {
        return true
      }
      el = el.parentElement
    }
    return false
  }

  const handleTabTouchStart = (e) => {
    if (editing || typeof window === 'undefined' || window.innerWidth >= 640) return
    if (e.touches.length !== 1 || shouldIgnoreSwipe(e.target, tabContentRef.current)) {
      swipeStateRef.current = null
      return
    }
    const touch = e.touches[0]
    swipeStateRef.current = {
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: Date.now(),
    }
  }

  const handleTabTouchEnd = (e) => {
    const swipe = swipeStateRef.current
    swipeStateRef.current = null
    if (!swipe || editing || typeof window === 'undefined' || window.innerWidth >= 640) return
    const touch = e.changedTouches[0]
    if (!touch) return

    const dx = touch.clientX - swipe.startX
    const dy = touch.clientY - swipe.startY
    const dt = Date.now() - swipe.startTime
    if (dt > 600 || Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.4) return

    const currentIndex = DRAWER_TABS.findIndex((tab) => tab.id === drawerTab)
    if (currentIndex === -1) return
    const nextIndex = dx < 0 ? currentIndex + 1 : currentIndex - 1
    if (nextIndex >= 0 && nextIndex < DRAWER_TABS.length) {
      setDrawerTab(DRAWER_TABS[nextIndex].id)
    }
  }

  // Handle Escape key to close smoothly
  useEffect(() => {
    if (!open) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        e.stopPropagation()
        close()
      }
    }
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [open])

  const activeTabKey = selectedVehicle ? `${selectedVehicle.id}:${drawerTab}` : null
  const selectedTabData = activeTabKey ? tabData[activeTabKey] : null
  const tabLoading = activeTabKey ? Boolean(loadingTabs[activeTabKey]) : false
  const tabError = activeTabKey ? tabErrors[activeTabKey] || null : null
  const tabVehicle = useMemo(() => {
    const cached = selectedTabData?.vehicle
    if (!cached) return selectedVehicle
    if (!selectedVehicle) return cached
    return {
      ...cached,
      ...selectedVehicle,
      voltageV: selectedVehicle.voltageV ?? cached.voltageV,
      currentA: selectedVehicle.currentA ?? cached.currentA,
      currentSign: selectedVehicle.currentSign ?? cached.currentSign,
      batteryTempC: selectedVehicle.batteryTempC ?? cached.batteryTempC,
      health: selectedVehicle.health ?? cached.health,
      efficiencyWhPerKm: selectedVehicle.efficiencyWhPerKm ?? cached.efficiencyWhPerKm,
      rangeKm: selectedVehicle.rangeKm ?? cached.rangeKm,
      totalRangeKm: selectedVehicle.totalRangeKm ?? cached.totalRangeKm,
    }
  }, [selectedTabData?.vehicle, selectedVehicle])
  const battData = selectedTabData?.batteryTrend24h || { points: [], labels: [] }
  const timelineEvents = selectedTabData?.recentTimeline || []
  const trips = selectedTabData?.trips || []

  const startEdit = () => {
    const source = tabVehicle || selectedVehicle
    setEditForm({
      statusOverride: source.statusOverride ?? '',
      location: source.location ?? '',
      driver: source.driver ?? '',
      driverPhone: source.driverPhone ?? '',
      hubSupervisorName: source.hubSupervisorName ?? '',
      hubSupervisorPhone: source.hubSupervisorPhone ?? '',
      hubSupervisorEmail: source.hubSupervisorEmail ?? '',
      clientName: source.clientName ?? '',
      batterySerial: source.batterySerial ?? '',
      batteryCapacityKwh: source.batteryCapacityKwh ?? '',
      batteryChemistry: source.batteryChemistry ?? 'LFP',
      totalRangeKm: source.totalRangeKm ?? '',
      simNumber: source.simNumber ?? '',
      chassisNumber: source.chassisNumber ?? '',
      firmware: source.firmware ?? '',
      insuranceExpiry: source.insuranceExpiry ?? '',
      fitnessExpiry: source.fitnessExpiry ?? '',
      warrantyExpiry: source.warrantyExpiry ?? '',
    })
    setEditing(true)
  }

  const saveEdit = async () => {
    setIsSavingEdit(true)
    try {
      const payload = {
        statusOverride: editForm.statusOverride ?? '',
        location: editForm.location,
        driver: editForm.driver,
        driverPhone: editForm.driverPhone,
        hubSupervisorName: editForm.hubSupervisorName,
        hubSupervisorPhone: editForm.hubSupervisorPhone,
        hubSupervisorEmail: editForm.hubSupervisorEmail,
        clientName: editForm.clientName,
        batterySerial: editForm.batterySerial,
        batteryChemistry: editForm.batteryChemistry,
        simNumber: editForm.simNumber,
        chassisNumber: editForm.chassisNumber,
        firmware: editForm.firmware,
        insuranceExpiry: editForm.insuranceExpiry,
        fitnessExpiry: editForm.fitnessExpiry,
        warrantyExpiry: editForm.warrantyExpiry,
      }
      if (editForm.batteryCapacityKwh !== '' && Number.isFinite(Number(editForm.batteryCapacityKwh))) {
        payload.batteryCapacityKwh = Number(editForm.batteryCapacityKwh)
      }
      if (editForm.totalRangeKm !== '' && Number.isFinite(Number(editForm.totalRangeKm))) {
        payload.totalRangeKm = Number(editForm.totalRangeKm)
      }

      const result = await updateVehicle(selectedVehicle.id, payload)
      setTabData((prev) => {
        const next = { ...prev }
        const prefix = `${selectedVehicle.id}:`
        for (const key of Object.keys(next)) {
          if (key.startsWith(prefix)) delete next[key]
        }
        return next
      })
      setEditing(false)
      const skipped = result?.skippedBatteryFlowFields || []
      if (skipped.length > 0) {
        showToast(`Vehicle saved (BatteryFlow-managed fields preserved: ${skipped.join(', ')})`)
      } else {
        showToast('Vehicle details saved')
      }
    } catch (error) {
      showToast(error.message || 'Unable to save vehicle details')
    } finally {
      setIsSavingEdit(false)
    }
  }

  const openOnMap = () => {
    navigate(`/geofences?vehicle=${encodeURIComponent(selectedVehicle.id)}`)
    close()
  }

  const meta = selectedVehicle ? STATUS_META[selectedVehicle.status] : null

  return (
    <>
      {/* 1. Fullscreen Live Map on the Left Side of the Vehicle Drawer
          ─────────────────────────────────────────────────────────────
          KEEP-ALIVE strategy: render once `mountedVehicle` is set (first open)
          and never unmount again. Visibility is toggled with CSS so the
          Leaflet instance stays alive across vehicle switches and re-opens.
          This means 20 vehicle opens = 1 L.map() init, not 20.             */}
      <div
        style={{
          position: 'fixed',
          top: '10px',
          bottom: '10px',
          left: '10px',
          right: 'calc(462px + 10px)',
          zIndex: 110,
          // Visible only on desktop when drawer is open and map toggle is on
          display: open && showMap && mountedVehicle ? undefined : 'none',
        }}
        className="hidden sm:flex flex-col bg-base overflow-hidden border border-line rounded-xl shadow-2xl"
      >
        {mountedVehicle && (
          <VehicleLeftMap
            selectedVehicle={mountedVehicle}
            onClose={handleCloseMap}
            onRefresh={refreshTelemetry}
            activePlaybackTrip={activePlaybackTrip}
            onStopPlayback={handleStopPlayback}
          />
        )}
      </div>

      {/* Backdrop overlay behind drawer and map */}
      {open && (
        <div
          role="presentation"
          aria-hidden="true"
          onClick={close}
          className={`hidden sm:block fixed inset-0 transition-opacity cursor-pointer ${
            showMap ? 'z-[105] bg-black/60 backdrop-blur-xs' : 'z-[115] bg-black/40 backdrop-blur-[2px]'
          }`}
        />
      )}

      {/* Mobile Map View when mobileTab === 'map'
          Same keep-alive: render once and hide/show with CSS.               */}
      <div
        style={{
          position: 'fixed',
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 125,
          display: open && mobileTab === 'map' && mountedVehicle ? undefined : 'none',
        }}
        className="flex sm:hidden flex-col bg-base overflow-hidden"
      >
        {mountedVehicle && (
          <VehicleLeftMap
            selectedVehicle={mountedVehicle}
            onClose={handleCloseMap}
            onRefresh={refreshTelemetry}
            activePlaybackTrip={activePlaybackTrip}
            onStopPlayback={handleStopPlayback}
          />
        )}
      </div>

      {/* 2. Main Vehicle Drawer on the Right */}
      <aside
        data-component="VehicleDrawer"
        role="dialog"
        aria-label="Vehicle Details & Controls"
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '462px',
          position: 'fixed',
          top: 0,
          bottom: 0,
          right: 0,
          zIndex: 120,
        }}
        className={`h-dvh max-w-full overflow-y-auto overscroll-contain bg-panel sm:border-l sm:border-line sm:shadow-2xl pb-12 sm:pb-0 transition-all duration-300 ease-in-out ${
          open
            ? 'translate-x-0 opacity-100 pointer-events-auto'
            : 'translate-x-full opacity-0 pointer-events-none'
        } ${mobileTab === 'map' ? 'hidden sm:block' : 'block'}`}
      >
        {selectedVehicle && (
          <>
            {/* Sticky Header & Tabs Bar */}
            <div className="sticky top-0 z-30 bg-panel shadow-sm">
              <VehicleDrawerHeader
                selectedVehicle={selectedVehicle}
                editing={editing}
                onToggleEdit={() => {
                  if (editing) {
                    setEditing(false)
                  } else {
                    startEdit()
                  }
                }}
                onClose={close}
              />

              <VehicleDrawerTabs
                activeTab={drawerTab}
                onSelectTab={(tabId) => {
                  setDrawerTab(tabId)
                  setEditing(false)
                }}
                tripsCount={trips.length}
              />
            </div>

            {/* Firmware Updating Progress Banner */}
            {updatingVehicles[selectedVehicle.id] !== undefined && (
              <div className="border-b border-line-soft px-5 py-3 bg-accent/5">
                <div className="flex justify-between text-[11.5px] font-semibold text-accent mb-1.5">
                  <span>Flashing Firmware...</span>
                  <span className="font-mono tabular-nums">{updatingVehicles[selectedVehicle.id]}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full border border-accent/20 bg-panel-2">
                  <div
                    className="h-full rounded-full bg-accent transition-all duration-300"
                    style={{ width: `${updatingVehicles[selectedVehicle.id]}%` }}
                  />
                </div>
              </div>
            )}

            {/* Editing Form OR Active Tab Content */}
            {editing ? (
              <EditVehicleForm
                editForm={editForm}
                setEditForm={setEditForm}
                selectedVehicle={selectedVehicle}
                onSave={saveEdit}
                onCancel={() => setEditing(false)}
                isSaving={isSavingEdit}
              />
            ) : (
              <div
                ref={tabContentRef}
                onTouchStart={handleTabTouchStart}
                onTouchEnd={handleTabTouchEnd}
              >
                {(tabLoading || tabError) && (
                  <div role={tabError ? 'alert' : 'status'} className={`border-b border-line-soft px-5 py-2 text-[11px] ${tabError ? 'text-rose-400' : 'text-dim'}`}>
                    {tabLoading ? `Loading ${drawerTab}…` : `${tabError} `}
                    {tabError && <button type="button" className="underline" onClick={() => loadDrawerTab(drawerTab, true)}>Retry</button>}
                  </div>
                )}
                <div style={{ display: drawerTab === 'telemetry' ? 'block' : 'none' }}>
                  <LiveTelemetryTab
                    selectedVehicle={tabVehicle}
                    meta={meta}
                    telemetryLoading={false}
                    updatingVehicles={updatingVehicles}
                    settings={settings}
                    battData={battData}
                    sohCurve={selectedTabData?.sohCurve || null}
                    onSelectTab={setDrawerTab}
                    timelineEvents={timelineEvents}
                    timelineLoading={tabLoading}
                    timelineError={tabError}
                    onRefreshTimeline={() => loadDrawerTab('telemetry', true)}
                    trips={trips}
                    openOnMap={openOnMap}
                    confirmDelete={confirmDelete}
                    setConfirmDelete={setConfirmDelete}
                    onDeleteVehicle={canArchiveVehicle ? deleteVehicle : null}
                    activePlaybackTrip={activePlaybackTrip}
                    onStartPlayback={handleStartPlayback}
                    onStopPlayback={handleStopPlayback}
                  />
                </div>

                {drawerTab === 'trips' && (
                  <TripsTab
                    vehicle={tabVehicle}
                    trips={selectedTabData?.trips || []}
                    historySync={selectedTabData?.historySync}
                    onRetryLocations={() => loadDrawerTab('trips', true)}
                    activePlaybackTrip={activePlaybackTrip}
                    onStartPlayback={handleStartPlayback}
                    onStopPlayback={handleStopPlayback}
                  />
                )}

                {drawerTab === 'distance' && (
                  <DistanceTab selectedVehicle={tabVehicle} />
                )}

                {drawerTab === 'hardware' && (
                  <HardwareTab selectedVehicle={tabVehicle} />
                )}

                {drawerTab === 'specs' && (
                  <BatterySpecsTab selectedVehicle={tabVehicle} onStartEdit={canUpdateVehicle ? startEdit : null} />
                )}
                {drawerTab === 'charging' && (
                  <ChargingTab
                    selectedVehicle={tabVehicle}
                    sessions={selectedTabData?.sessions || []}
                    chargingFilter={chargingFilter}
                    setChargingFilter={setChargingFilter}
                    chargingCustomDate={chargingCustomDate}
                    setChargingCustomDate={setChargingCustomDate}
                    expandedSessionId={expandedSessionId}
                    setExpandedSessionId={setExpandedSessionId}
                    dateInputRef={dateInputRef}
                  />
                )}
                {drawerTab === 'parking' && (
                  <ParkingTab
                    selectedVehicle={tabVehicle}
                    sessions={selectedTabData?.sessions || []}
                    loading={tabLoading}
                  />
                )}
                {drawerTab === 'stoppage' && (
                  <StoppageTab
                    selectedVehicle={tabVehicle}
                    stoppages={selectedTabData?.stoppages || []}
                    loading={tabLoading}
                  />
                )}
                {drawerTab === 'compliance' && (
                  <ComplianceDocsTab selectedVehicle={tabVehicle} />
                )}
                {drawerTab === 'passport' && (
                  <PassportTab selectedVehicle={tabVehicle} />
                )}
                {drawerTab === 'contacts' && (
                  <DriverContactsTab selectedVehicle={tabVehicle} />
                )}
                {drawerTab === 'manage' && (
                  <ManageTab
                    selectedVehicle={tabVehicle}
                    onStartEdit={canUpdateVehicle ? startEdit : null}
                    onDeleteVehicle={canArchiveVehicle ? deleteVehicle : null}
                  />
                )}
              </div>
            )}
          </>
        )}
      </aside>

      {/* Mobile Floating View Switcher: Quick toggle between Map & Details on small viewports */}
      {open && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[130] flex sm:hidden items-center rounded-full border border-line bg-panel-2/95 p-1 backdrop-blur-md shadow-2xl">
          <button
            type="button"
            onClick={() => setMobileTab('map')}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              mobileTab === 'map'
                ? 'bg-accent text-black shadow-xs font-bold'
                : 'text-lo hover:text-hi'
            }`}
          >
            <Map className="h-3.5 w-3.5" />
            <span>Live Map</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileTab('drawer')}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
              mobileTab === 'drawer'
                ? 'bg-accent text-black shadow-xs font-bold'
                : 'text-lo hover:text-hi'
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Vehicle Info</span>
          </button>
        </div>
      )}
    </>
  )
}
