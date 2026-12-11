import { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import Topbar from '../components/Topbar'
import StatsRow from '../components/StatsRow'
import VehicleQuickRibbon from '../components/VehicleQuickRibbon'
import FleetStatusDonutCard from '../components/FleetStatusDonutCard'
import FleetHourlyTripsCard from '../components/FleetHourlyTripsCard'
import FleetOperationsEsgCard from '../components/FleetOperationsEsgCard'
import MapLeaflet from '../components/MapLeaflet'
import AlertsFeed from '../components/AlertsFeed'
import { RotateCw, Filter, ChevronDown, Check, ChevronRight, Maximize2, Minimize2 } from '../components/icons'
import { useFleet } from '../context/FleetContext'
import { useScrollLock } from '../hooks/useScrollLock'
import { getCachedDashboardSummary, getDashboardLiveStatus, getDashboardSummary } from '../services/dashboard'

const FILTER_OPTIONS = [
  { key: 'all', label: 'All Vehicles', color: null },
  { key: 'online', label: 'Online', color: 'bg-green' },
  { key: 'idle', label: 'Idle', color: 'bg-amber' },
  { key: 'alert', label: 'Alert', color: 'bg-red' },
  { key: 'offline', label: 'Offline', color: 'bg-gray' },
]

export default function Dashboard() {
  const { filteredVehicles, vehicles, statusFilter, setStatusFilter, showToast, refreshTelemetry, settings } = useFleet()
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [fullScreenMap, setFullScreenMap] = useState(false)
  const [dashboardSummary, setDashboardSummary] = useState(() => getCachedDashboardSummary()?.data || null)
  const [dashboardSummaryError, setDashboardSummaryError] = useState(false)
  const [liveStatusSplit, setLiveStatusSplit] = useState(null)
  const [liveStatusError, setLiveStatusError] = useState(false)
  useScrollLock(fullScreenMap)
  const [fullScreenFilterOpen, setFullScreenFilterOpen] = useState(false)
  const filterRef = useRef(null)
  const fullScreenFilterRef = useRef(null)

  useEffect(() => {
    const controller = new AbortController()
    const cached = getCachedDashboardSummary()
    if (cached?.data) {
      setDashboardSummary(cached.data)
      if (cached.isFresh) return () => controller.abort()
    }
    getDashboardSummary({ signal: controller.signal })
      .then((data) => {
        setDashboardSummary(data)
      })
      .catch((error) => { if (error.name !== 'AbortError' && !cached?.data) setDashboardSummaryError(true) })
    return () => controller.abort()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    const refreshLiveStatus = () => {
      getDashboardLiveStatus({ signal: controller.signal })
        .then((data) => { setLiveStatusSplit(data.liveVehicleStatusSplit || null); setLiveStatusError(false) })
        .catch((error) => { if (error.name !== 'AbortError') setLiveStatusError(true) })
    }
    const intervals = { 'Real-time': 10_000, '10s': 10_000, '30s': 30_000, '1m': 60_000 }
    const intervalMs = intervals[settings?.refreshInterval]
    refreshLiveStatus()
    const timer = intervalMs ? setInterval(refreshLiveStatus, intervalMs) : null
    return () => { if (timer) clearInterval(timer); controller.abort() }
  }, [settings?.refreshInterval])

  const handleRefresh = (e) => {
    e.stopPropagation()
    setIsRefreshing(true)
    if (refreshTelemetry) refreshTelemetry()
    getDashboardLiveStatus()
      .then((data) => { setLiveStatusSplit(data.liveVehicleStatusSplit || null); setLiveStatusError(false) })
      .catch(() => setLiveStatusError(true))
    if (showToast) showToast('Map telemetry refreshed')
    setTimeout(() => setIsRefreshing(false), 600)
  }

  // Close filter dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (filterRef.current && !filterRef.current.contains(e.target)) {
        setFilterOpen(false)
      }
      if (fullScreenFilterRef.current && !fullScreenFilterRef.current.contains(e.target)) {
        setFullScreenFilterOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Close full screen on Escape key
  useEffect(() => {
    if (!fullScreenMap) return
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation()
        e.stopPropagation()
        setFullScreenMap(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown, true)
    return () => window.removeEventListener('keydown', handleKeyDown, true)
  }, [fullScreenMap])

  const currentFilterObj = FILTER_OPTIONS.find((o) => o.key === statusFilter) || FILTER_OPTIONS[0]

  return (
    <div data-component="DashboardPage" data-slot="page-layout" className="flex min-h-0 flex-1 flex-col xl:overflow-hidden">
      <Topbar title="Fleet overview" subtitle="Connected vehicle telemetry & live location tracking" />

      <div className="flex-1 overflow-y-auto px-4 pb-24 pt-5 sm:px-6 md:pb-6">
        <StatsRow />

        {/* 1. Quick-Focus Vehicle Ribbon */}
        <VehicleQuickRibbon />

        {/* Main Grid: Map & Live Event Feed (Identical Heights) */}
        <div data-slot="main-grid" className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          {/* Aesthetic Fleet Tracking Map Container */}
          <div data-slot="map-card" className="flex h-[27rem] sm:h-[25rem] flex-col overflow-hidden rounded-xl border border-line bg-panel relative shadow-sm">
            {/* Professional Header Bar */}
            <div className="flex items-center justify-between border-b border-line-soft px-3.5 sm:px-4 py-2 shrink-0 bg-panel/40 gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                <span className="h-2 w-2 rounded-full bg-accent animate-pulse shrink-0" />
                <div className="font-display text-xs sm:text-sm font-semibold text-hi truncate">Fleet tracking map</div>
                <span className="shrink-0 rounded-full border border-line-soft bg-panel-2 px-1.5 sm:px-2 py-0.5 font-mono text-[10.5px] sm:text-xs text-dim tabular-nums">
                  {filteredVehicles.length} / {vehicles.length} Active
                </span>
              </div>

              <Link
                to="/vehicles"
                aria-label="View full fleet roster"
                className="shrink-0 inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-line bg-panel-2 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-lo transition-colors hover:bg-hover hover:text-hi shadow-xs"
              >
                <span>View roster</span>
                <ChevronRight className="h-3.5 w-3.5" strokeWidth={2.4} />
              </Link>
            </div>

            {/* Map Canvas with Floating Controls & Legend */}
            <div className="relative flex-1 h-full w-full">
              {/* Top-Left Floating Controls Toolbar (Icon only by default, expands on hover) */}
              <div
                data-slot="map-toolbar" className="absolute left-3 top-3 z-20 flex flex-col items-start gap-1.5"
                onClick={(e) => e.stopPropagation()}
              >
                {/* 1. View Full Map Button */}
                <button
                  data-action="expand-map"
                  onClick={() => setFullScreenMap(true)}
                  aria-label="View map in full screen mode"
                  className="group flex h-7 items-center gap-1.5 overflow-hidden rounded-lg border border-line bg-panel/90 px-2 text-xs font-medium text-hi backdrop-blur-md shadow-md transition-all duration-300 ease-out hover:pr-2.5 hover:border-accent/40 hover:bg-hover cursor-pointer"
                  title="View full map"
                >
                  <Maximize2 className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={2} />
                  <span className="max-w-0 opacity-0 whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-xs group-hover:opacity-100">
                    View full map
                  </span>
                </button>

                {/* 2. Refresh Button */}
                <button
                  data-action="refresh-telemetry"
                  onClick={handleRefresh}
                  aria-label="Refresh map telemetry"
                  className="group flex h-7 items-center gap-1.5 overflow-hidden rounded-lg border border-line bg-panel/90 px-2 text-xs font-medium text-hi backdrop-blur-md shadow-md transition-all duration-300 ease-out hover:pr-2.5 hover:border-accent/40 hover:bg-hover cursor-pointer"
                  title="Refresh map telemetry"
                >
                  <RotateCw className={`h-3.5 w-3.5 shrink-0 text-accent ${isRefreshing ? 'animate-spin' : ''}`} strokeWidth={2} />
                  <span className="max-w-0 opacity-0 whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-xs group-hover:opacity-100">
                    Refresh
                  </span>
                </button>

                {/* 3. Filter Status Dropdown Button */}
                <div className="relative" ref={filterRef}>
                  <button
                    data-action="toggle-status-filter"
                    onClick={() => setFilterOpen((prev) => !prev)}
                    aria-label="Filter map by vehicle status"
                    aria-expanded={filterOpen}
                    className="group flex h-7 items-center gap-1.5 overflow-hidden rounded-lg border border-line bg-panel/90 px-2 text-xs font-medium text-hi backdrop-blur-md shadow-md transition-all duration-300 ease-out hover:pr-2.5 hover:border-accent/40 hover:bg-hover cursor-pointer"
                    title="Filter status"
                  >
                    <Filter className="h-3.5 w-3.5 shrink-0 text-accent" strokeWidth={2} />
                    <div className="flex max-w-0 overflow-hidden items-center gap-1.5 opacity-0 whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-xs group-hover:opacity-100">
                      <span>{currentFilterObj.label}</span>
                      {currentFilterObj.color && (
                        <span className={`h-1.5 w-1.5 rounded-full ${currentFilterObj.color}`} />
                      )}
                      <ChevronDown className="h-3.5 w-3.5 text-dim" strokeWidth={2} />
                    </div>
                  </button>

                  {filterOpen && (
                    <div data-slot="status-filter-menu" className="absolute left-0 top-full mt-1 w-40 rounded-xl border border-line bg-panel-2 py-1 shadow-xl z-30 backdrop-blur">
                      <div className="px-3 py-1 font-mono text-xs uppercase tracking-wider text-dim">
                        Filter Status
                      </div>
                      {FILTER_OPTIONS.map((opt) => (
                        <button
                          data-action="select-status-filter"
                          key={opt.key}
                          onClick={() => {
                            setStatusFilter(opt.key)
                            setFilterOpen(false)
                          }}
                          className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                            statusFilter === opt.key
                              ? 'bg-accent/15 text-accent'
                              : 'text-lo hover:bg-hover hover:text-hi'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            {opt.color ? (
                              <span className={`h-1.5 w-1.5 rounded-full ${opt.color}`} />
                            ) : (
                              <span className="h-1.5 w-1.5 rounded-full bg-dim" />
                            )}
                            <span>{opt.label}</span>
                          </div>
                          {statusFilter === opt.key && (
                            <Check className="h-3.5 w-3.5 text-accent" strokeWidth={2.5} />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Leaflet Map */}
              <MapLeaflet
                vehicles={filteredVehicles}
                height="100%"
                showPlate={true}
                enableClustering={true}
                showGeofenceTooltip={false}
                showVehicleHoverTooltip={false}
              />
            </div>
          </div>

          {/* Right Column: Live Event Feed Widget - Exactly Matching Map Height */}
          <div data-slot="live-event-feed-card" className="flex h-[22rem] sm:h-[25rem] flex-col rounded-xl border border-line bg-panel overflow-hidden shadow-sm">
            <div className="flex items-center gap-2 border-b border-line-soft px-4 py-3 shrink-0">
              <span className="h-2 w-2 rounded-full bg-red-600 animate-pulse" />
              <div className="font-display text-sm font-semibold text-hi">Live event feed</div>
            </div>
            <AlertsFeed limit={8} showSearchFilter={false} showSeeAll={true} />
          </div>
        </div>

        {/* Operational Intelligence & Activity Sections */}
        <div data-slot="analytics-grid" className="grid grid-cols-1 lg:grid-cols-2 gap-4 mt-4">
          <FleetStatusDonutCard statusSplit={liveStatusSplit} loadError={liveStatusError} />
          <FleetHourlyTripsCard />
        </div>
        <div className="mt-4 pb-6">
          <FleetOperationsEsgCard summary={dashboardSummary} loadError={dashboardSummaryError} />
        </div>
      </div>

      {/* Full Screen Map Modal Overlay */}
      {fullScreenMap && (
        <div className="fixed inset-0 z-[2000] flex flex-col bg-base backdrop-blur-lg">
          <div className="flex items-center justify-between border-b border-line bg-panel px-4 py-2.5 sm:px-6 sm:py-3.5 gap-2">
            <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
              <span className="h-2 w-2 rounded-full bg-accent animate-pulse shrink-0" />
              <span className="font-display text-xs sm:text-sm font-bold text-hi truncate">
                Fleet Tracking Map <span className="hidden sm:inline">— Full View</span>
              </span>
              <span className="shrink-0 rounded-full border border-line bg-panel-2 px-2 sm:px-2.5 py-0.5 font-mono text-[10.5px] sm:text-xs text-dim">
                {filteredVehicles.length} Vehicles
              </span>
            </div>
            <button
              data-action="exit-fullscreen-map"
              onClick={() => setFullScreenMap(false)}
              className="shrink-0 flex items-center gap-1 sm:gap-1.5 rounded-lg border border-line bg-panel-2 px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-hi hover:bg-hover hover:border-accent/40 transition-colors cursor-pointer"
            >
              <Minimize2 className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-accent" strokeWidth={2} />
              <span className="hidden sm:inline">Exit Full Screen</span>
              <span className="sm:hidden">Exit</span>
            </button>
          </div>
          <div className="relative flex-1 w-full h-full">
            {/* Top-Left Floating Controls Toolbar for Full Screen View */}
            <div
              className="absolute left-4 top-4 z-[1000] flex flex-col items-start gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Refresh Button */}
              <button
                data-action="refresh-fullscreen-map"
                onClick={handleRefresh}
                className="group flex h-8 items-center gap-1.5 overflow-hidden rounded-lg border border-line bg-panel/90 px-2 text-xs font-medium text-hi backdrop-blur-md shadow-lg transition-all duration-300 ease-out hover:pr-3 hover:border-accent/40 hover:bg-hover cursor-pointer"
                title="Refresh map telemetry"
              >
                <RotateCw className={`h-4 w-4 shrink-0 text-accent ${isRefreshing ? 'animate-spin' : ''}`} strokeWidth={2} />
                <span className="max-w-0 opacity-0 whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-xs group-hover:opacity-100">
                  Refresh
                </span>
              </button>

              {/* Filter Status Dropdown Button */}
              <div className="relative" ref={fullScreenFilterRef}>
                <button
                  data-action="toggle-fullscreen-filter"
                  onClick={() => setFullScreenFilterOpen((prev) => !prev)}
                  className="group flex h-8 items-center gap-1.5 overflow-hidden rounded-lg border border-line bg-panel/90 px-2 text-xs font-medium text-hi backdrop-blur-md shadow-lg transition-all duration-300 ease-out hover:pr-3 hover:border-accent/40 hover:bg-hover cursor-pointer"
                  title="Filter status"
                >
                  <Filter className="h-4 w-4 shrink-0 text-accent" strokeWidth={2} />
                  <div className="flex max-w-0 overflow-hidden items-center gap-1.5 opacity-0 whitespace-nowrap transition-all duration-300 ease-out group-hover:max-w-xs group-hover:opacity-100">
                    <span>{currentFilterObj.label}</span>
                    {currentFilterObj.color && (
                      <span className={`h-1.5 w-1.5 rounded-full ${currentFilterObj.color}`} />
                    )}
                    <ChevronDown className="h-3.5 w-3.5 text-dim" strokeWidth={2} />
                  </div>
                </button>

                {fullScreenFilterOpen && (
                  <div className="absolute left-0 top-full mt-1.5 w-44 rounded-xl border border-line bg-panel-2 py-1 shadow-2xl z-[1001] backdrop-blur">
                    <div className="px-3 py-1 font-mono text-xs uppercase tracking-wider text-dim">
                      Filter Status
                    </div>
                    {FILTER_OPTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        onClick={() => {
                          setStatusFilter(opt.key)
                          setFullScreenFilterOpen(false)
                        }}
                        className={`flex w-full items-center justify-between px-3 py-1.5 text-left text-xs font-medium transition-colors cursor-pointer ${
                          statusFilter === opt.key
                            ? 'bg-accent/15 text-accent'
                            : 'text-lo hover:bg-hover hover:text-hi'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {opt.color ? (
                            <span className={`h-1.5 w-1.5 rounded-full ${opt.color}`} />
                          ) : (
                            <span className="h-1.5 w-1.5 rounded-full bg-dim" />
                          )}
                          <span>{opt.label}</span>
                        </div>
                        {statusFilter === opt.key && (
                          <Check className="h-3.5 w-3.5 text-accent" strokeWidth={2.5} />
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <MapLeaflet
              vehicles={filteredVehicles}
              height="100%"
              showPlate={true}
              enableClustering={true}
              showGeofenceTooltip={false}
              showVehicleHoverTooltip={false}
            />
          </div>
        </div>
      )}
    </div>
  )
}
