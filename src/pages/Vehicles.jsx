import { useState, useEffect, useRef, useMemo } from 'react'
import Topbar from '../components/Topbar'
import VehicleTable from '../components/VehicleTable'
import {
  Plus,
  RotateCw,
  ChevronDown,
  UploadCloud,
  Trash2,
  Filter,
  Search,
  X,
  Download,
} from '../components/icons'
import { useFleet } from '../context/FleetContext'

const STATUS_FILTER_OPTIONS = [
  { key: 'all', label: 'All', dot: null },
  { key: 'online', label: 'Online', dot: 'bg-green' },
  { key: 'idle', label: 'Idle', dot: 'bg-amber' },
  { key: 'alert', label: 'Alert', dot: 'bg-red' },
  { key: 'offline', label: 'Offline', dot: 'bg-gray' },
]

const BATTERY_FILTER_OPTIONS = [
  { key: 'all', label: 'All' },
  { key: 'low', label: '≤ 20%' },
  { key: 'medium', label: '21–50%' },
  { key: 'healthy', label: '> 50%' },
]

export default function Vehicles() {
  const {
    vehicles,
    filteredVehicles,
    geofences,
    setIsAddVehicleOpen,
    vehiclesLoading,
    vehiclesError,
    archivedVehicles,
    archivedLoading,
    archivedError,
    refreshArchivedVehicles,
    restoreVehicle,
    hasPermission,
    statusFilter,
    setStatusFilter,
    hubFilter,
    setHubFilter,
    typeFilter,
    setTypeFilter,
    batteryFilter,
    setBatteryFilter,
    searchQuery,
    setSearchQuery,
    resetVehicleFilters,
  } = useFleet()
  const canAddVehicle = hasPermission('vehicles:update')
  const canArchiveVehicle = hasPermission('vehicles:archive')
  const [viewTab, setViewTab] = useState('active') // 'active' | 'archived'
  const [restoringId, setRestoringId] = useState(null)
  const [showFilterMenu, setShowFilterMenu] = useState(false)
  const [showActionsMenu, setShowActionsMenu] = useState(false)
  const [showExportMenu, setShowExportMenu] = useState(false)
  const filterMenuRef = useRef(null)
  const actionsMenuRef = useRef(null)
  const exportMenuRef = useRef(null)

  useEffect(() => {
    if (!showFilterMenu && !showActionsMenu && !showExportMenu) return
    const handleClickOutside = (e) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target)) {
        setShowFilterMenu(false)
      }
      if (actionsMenuRef.current && !actionsMenuRef.current.contains(e.target)) {
        setShowActionsMenu(false)
      }
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) {
        setShowExportMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [showFilterMenu, showActionsMenu, showExportMenu])

  const statusCounts = useMemo(() => {
    const counts = { all: vehicles.length, online: 0, idle: 0, alert: 0, offline: 0 }
    for (const v of vehicles) {
      const key = String(v?.status || 'offline').toLowerCase()
      if (counts[key] !== undefined) counts[key] += 1
    }
    return counts
  }, [vehicles])

  const hubOptions = useMemo(() => {
    const names = new Set()
    for (const g of geofences || []) {
      if (g?.type === 'Depot') {
        const label = String(g.hubName || g.name || '').trim()
        if (label) names.add(label)
      }
    }
    for (const v of vehicles || []) {
      const label = String(v?.customerHubName || v?.location || '').trim()
      if (label) names.add(label)
    }
    return Array.from(names).sort((a, b) => a.localeCompare(b))
  }, [geofences, vehicles])

  const typeOptions = useMemo(() => {
    const types = new Set()
    for (const v of vehicles || []) {
      const t = String(v?.type || v?.assetType || '').trim()
      if (t) types.add(t)
    }
    return Array.from(types).sort((a, b) => a.localeCompare(b))
  }, [vehicles])

  const activeFilterCount =
    (statusFilter !== 'all' ? 1 : 0) +
    (hubFilter !== 'all' ? 1 : 0) +
    (typeFilter !== 'all' ? 1 : 0) +
    (batteryFilter !== 'all' ? 1 : 0)

  const hasAnyActiveFilter = activeFilterCount > 0 || Boolean(searchQuery.trim())

  useEffect(() => {
    if (canArchiveVehicle && viewTab === 'archived') {
      refreshArchivedVehicles().catch(() => {})
    }
  }, [canArchiveVehicle, viewTab, refreshArchivedVehicles])

  const exportToCSV = (data) => {
    const headers = [
      'ID', 'Name', 'Plate', 'Type', 'Model', 'Driver', 'Status', 
      'Device ID', 'SIM Number', 'Firmware', 'Battery', 'Health', 'Speed (km/h)', 
      'Range (km)', 'Location', 'Latitude', 'Longitude', 'Odometer (km)'
    ]
    const rows = data.map(v => [
      v.id,
      v.name,
      v.plate,
      v.type || '4 Wheeler',
      v.model,
      v.driver,
      v.status,
      v.deviceId,
      v.firmware,
      v.battery,
      v.health,
      v.speed,
      v.rangeKm,
      v.location,
      v.lat,
      v.lon,
      v.odometerKm
    ])
    
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(','), ...rows.map(e => e.map(val => `"${String(val ?? '').replace(/"/g, '""')}"`).join(','))].join('\n')
    
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement("a")
    link.setAttribute("href", encodedUri)
    link.setAttribute("download", `fleet_roster_${new Date().toISOString().split('T')[0]}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const exportToJSON = (data) => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2))
    const link = document.createElement("a")
    link.setAttribute("href", dataStr)
    link.setAttribute("download", `fleet_roster_${new Date().toISOString().split('T')[0]}.json`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  return (
    <div data-component="VehiclesPage" data-slot="page-layout" className="flex min-h-0 flex-1 flex-col md:overflow-hidden">
      <Topbar title="Vehicles" subtitle="Full fleet roster and live device status" />

      <div className="flex flex-1 flex-col overflow-y-auto px-4 pb-24 py-5 sm:px-6 md:overflow-hidden md:pb-5">
        <div data-slot="roster-card" className="flex flex-1 flex-col md:overflow-hidden rounded-xl border border-line bg-panel">
          <div data-slot="roster-toolbar" className="border-b border-line-soft">
            <div className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
              {/* Left: Title, Count Badge & Quick Search */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="font-display text-[13.5px] font-semibold">
                    {viewTab === 'archived' ? 'Archived vehicles' : 'All vehicles'}
                  </span>
                  {viewTab === 'active' ? (
                    <span className="rounded-full bg-panel-2 border border-line px-2 py-0.5 font-mono text-[10.5px] text-lo tabular-nums">
                      {hasAnyActiveFilter
                        ? `${filteredVehicles.length} / ${vehicles.length}`
                        : vehicles.length}
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber/15 px-2 py-0.5 text-[10px] font-semibold text-amber tabular-nums">
                      Archived ({archivedVehicles.length})
                    </span>
                  )}
                </div>

                {viewTab === 'active' && (
                  <div className="relative w-full min-w-[200px] sm:w-72 md:w-80">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-dim" strokeWidth={2} />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search vehicle, plate, hub..."
                      className="w-full rounded-lg border border-line bg-panel-2 py-1 pl-8 pr-7 text-[11.5px] text-hi placeholder:text-dim focus:border-accent/50 focus:outline-hidden transition-colors"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Clear search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 text-dim hover:text-hi cursor-pointer"
                      >
                        <X className="h-3 w-3" strokeWidth={2.2} />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Right: Unified Filter Popover, Actions, Export */}
              <div className="flex flex-wrap items-center gap-2">
                {viewTab === 'active' && (
                  <>
                    {/* Unified Filter Button & Popover */}
                    <div className="relative" ref={filterMenuRef}>
                      <button
                        type="button"
                        data-action="toggle-vehicle-filters"
                        onClick={() => {
                          setShowFilterMenu((prev) => !prev)
                          setShowActionsMenu(false)
                          setShowExportMenu(false)
                        }}
                        className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                          activeFilterCount > 0 || showFilterMenu
                            ? 'border-accent/40 bg-accent/15 text-accent'
                            : 'border-line bg-panel-2 text-lo hover:bg-hover hover:text-hi'
                        }`}
                      >
                        <Filter className="h-3 w-3" strokeWidth={2.2} />
                        <span>Filter</span>
                        {activeFilterCount > 0 && (
                          <span className="rounded-full bg-accent px-1.5 py-0.25 font-mono text-[9.5px] font-bold text-black">
                            {activeFilterCount}
                          </span>
                        )}
                        <ChevronDown className="h-3 w-3 opacity-75" strokeWidth={2.2} />
                      </button>

                      {showFilterMenu && (
                        <div
                          data-slot="vehicle-filter-popover"
                          className="absolute right-0 mt-1.5 z-30 w-72 rounded-xl border border-line bg-panel p-3.5 shadow-xl space-y-3.5"
                        >
                          {/* Status Section */}
                          <div>
                            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-dim">
                              Status
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {STATUS_FILTER_OPTIONS.map((opt) => {
                                const active = statusFilter === opt.key
                                return (
                                  <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => setStatusFilter(opt.key)}
                                    className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10.5px] font-medium transition-colors cursor-pointer ${
                                      active
                                        ? 'border-accent/40 bg-accent/15 text-accent'
                                        : 'border-line bg-panel-2 text-lo hover:text-hi'
                                    }`}
                                  >
                                    {opt.dot && <span className={`h-1.5 w-1.5 rounded-full ${opt.dot}`} />}
                                    <span>{opt.label}</span>
                                    <span className="font-mono text-[9.5px] opacity-70 tabular-nums">
                                      {statusCounts[opt.key] ?? 0}
                                    </span>
                                  </button>
                                )
                              })}
                            </div>
                          </div>

                          {/* Hub / Depot Section */}
                          <div>
                            <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-dim">
                              Hub / Depot
                            </label>
                            <select
                              value={hubFilter}
                              onChange={(e) => setHubFilter(e.target.value)}
                              className="w-full rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[11.5px] text-hi focus:border-accent/50 focus:outline-hidden cursor-pointer"
                            >
                              <option value="all">All Hubs ({hubOptions.length})</option>
                              {hubOptions.map((hub) => (
                                <option key={hub} value={hub}>
                                  {hub}
                                </option>
                              ))}
                            </select>
                          </div>

                          {/* Vehicle Type Section */}
                          {typeOptions.length > 0 && (
                            <div>
                              <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-dim">
                                Vehicle Type
                              </label>
                              <select
                                value={typeFilter}
                                onChange={(e) => setTypeFilter(e.target.value)}
                                className="w-full rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[11.5px] text-hi focus:border-accent/50 focus:outline-hidden cursor-pointer"
                              >
                                <option value="all">All Types</option>
                                {typeOptions.map((t) => (
                                  <option key={t} value={t}>
                                    {t}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {/* Battery Level Section */}
                          <div>
                            <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-dim">
                              Battery Level
                            </div>
                            <div className="grid grid-cols-4 gap-1">
                              {BATTERY_FILTER_OPTIONS.map((opt) => {
                                const active = batteryFilter === opt.key
                                return (
                                  <button
                                    key={opt.key}
                                    type="button"
                                    onClick={() => setBatteryFilter(opt.key)}
                                    className={`rounded-md border py-1 text-center text-[10.5px] font-medium transition-colors cursor-pointer ${
                                      active
                                        ? 'border-accent/40 bg-accent/15 text-accent'
                                        : 'border-line bg-panel-2 text-lo hover:text-hi'
                                    }`}
                                  >
                                    {opt.label}
                                  </button>
                                )
                              })}
                            </div>
                          </div>

                          {/* Popover Footer */}
                          <div className="flex items-center justify-between border-t border-line-soft pt-2.5">
                            <button
                              type="button"
                              onClick={resetVehicleFilters}
                              className="text-[11px] font-medium text-dim hover:text-hi cursor-pointer"
                            >
                              Reset all
                            </button>
                            <button
                              type="button"
                              onClick={() => setShowFilterMenu(false)}
                              className="rounded-md bg-accent/20 px-3 py-1 text-[11px] font-semibold text-accent hover:bg-accent/30 cursor-pointer"
                            >
                              Done
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}

                {/* Unified Actions Dropdown */}
                {(canAddVehicle || canArchiveVehicle) && (
                  <div className="relative" ref={actionsMenuRef}>
                    <button
                      type="button"
                      data-action="toggle-vehicle-actions"
                      onClick={() => {
                        setShowActionsMenu((prev) => !prev)
                        setShowFilterMenu(false)
                        setShowExportMenu(false)
                      }}
                      className="flex items-center gap-1.5 rounded-lg bg-accent/15 px-2.5 py-1 text-[11px] font-medium text-accent hover:bg-accent/25 transition-colors cursor-pointer"
                    >
                      <Plus className="h-3 w-3" strokeWidth={2.5} />
                      <span>Actions</span>
                      <ChevronDown className="h-3 w-3 opacity-80" strokeWidth={2.2} />
                    </button>
                    {showActionsMenu && (
                      <div
                        data-slot="vehicle-actions-dropdown"
                        className="absolute right-0 mt-1.5 z-30 w-48 rounded-lg border border-line bg-panel shadow-md py-1"
                      >
                        {canAddVehicle && (
                          <button
                            type="button"
                            data-action="open-add-vehicle"
                            onClick={() => {
                              setIsAddVehicleOpen('bulk')
                              setShowActionsMenu(false)
                            }}
                            className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[11.5px] text-lo hover:bg-hover hover:text-hi cursor-pointer"
                          >
                            <UploadCloud className="h-3.5 w-3.5 text-accent" strokeWidth={2} />
                            <span>Bulk Update / Add</span>
                          </button>
                        )}
                        {canArchiveVehicle && (
                          <button
                            type="button"
                            data-action={viewTab === 'archived' ? 'view-active-vehicles' : 'view-archived-vehicles'}
                            onClick={() => {
                              setViewTab(viewTab === 'archived' ? 'active' : 'archived')
                              setShowActionsMenu(false)
                            }}
                            className="flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-[11.5px] text-lo hover:bg-hover hover:text-hi cursor-pointer"
                          >
                            <span className="flex items-center gap-2">
                              {viewTab === 'archived' ? (
                                <RotateCw className="h-3.5 w-3.5 text-accent" strokeWidth={2} />
                              ) : (
                                <Trash2 className="h-3.5 w-3.5 text-amber" strokeWidth={2} />
                              )}
                              <span>{viewTab === 'archived' ? 'Active Vehicles' : 'Archived Vehicles'}</span>
                            </span>
                            {viewTab === 'active' && archivedVehicles.length > 0 && (
                              <span className="rounded-full bg-amber/15 px-1.5 py-0.5 font-mono text-[10px] text-amber">
                                {archivedVehicles.length}
                              </span>
                            )}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Export Dropdown */}
                <div className="relative" ref={exportMenuRef}>
                  <button
                    type="button"
                    data-action="toggle-export-menu"
                    onClick={() => {
                      setShowExportMenu((prev) => !prev)
                      setShowFilterMenu(false)
                      setShowActionsMenu(false)
                    }}
                    className="flex items-center gap-1.5 rounded-lg border border-line bg-panel-2 px-2.5 py-1 text-[11px] font-medium text-lo hover:bg-hover hover:text-hi transition-colors cursor-pointer"
                  >
                    <Download className="h-3 w-3" strokeWidth={2} />
                    <span>Export</span>
                    <ChevronDown className="h-3 w-3 opacity-75" strokeWidth={2.2} />
                  </button>
                  {showExportMenu && (
                    <div data-slot="export-menu-dropdown" className="absolute right-0 mt-1.5 z-30 w-36 rounded-lg border border-line bg-panel shadow-md py-1">
                      <button
                        type="button"
                        data-action="export-csv"
                        onClick={() => {
                          exportToCSV(viewTab === 'archived' ? archivedVehicles : filteredVehicles)
                          setShowExportMenu(false)
                        }}
                        className="w-full px-3 py-1.5 text-left text-[11.5px] hover:bg-hover text-lo hover:text-hi cursor-pointer"
                      >
                        Export CSV
                      </button>
                      <button
                        type="button"
                        data-action="export-json"
                        onClick={() => {
                          exportToJSON(viewTab === 'archived' ? archivedVehicles : filteredVehicles)
                          setShowExportMenu(false)
                        }}
                        className="w-full px-3 py-1.5 text-left text-[11.5px] hover:bg-hover text-lo hover:text-hi cursor-pointer"
                      >
                        Export JSON
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Active Filter Summary Strip */}
            {viewTab === 'active' && hasAnyActiveFilter && (
              <div className="flex flex-wrap items-center gap-1.5 border-t border-line-soft/60 bg-panel-2/30 px-4 py-2 text-[10.5px]">
                <span className="text-dim mr-1">Active filters:</span>
                {statusFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-accent hover:bg-accent/20 cursor-pointer"
                  >
                    <span>Status: {statusFilter}</span>
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
                {hubFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setHubFilter('all')}
                    className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-accent hover:bg-accent/20 cursor-pointer"
                  >
                    <span>Hub: {hubFilter}</span>
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
                {typeFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setTypeFilter('all')}
                    className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-accent hover:bg-accent/20 cursor-pointer"
                  >
                    <span>Type: {typeFilter}</span>
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
                {batteryFilter !== 'all' && (
                  <button
                    type="button"
                    onClick={() => setBatteryFilter('all')}
                    className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-accent hover:bg-accent/20 cursor-pointer"
                  >
                    <span>Battery: {BATTERY_FILTER_OPTIONS.find((b) => b.key === batteryFilter)?.label}</span>
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="inline-flex items-center gap-1 rounded-full border border-accent/30 bg-accent/10 px-2 py-0.5 text-accent hover:bg-accent/20 cursor-pointer"
                  >
                    <span>Search: “{searchQuery.trim()}”</span>
                    <X className="h-2.5 w-2.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={resetVehicleFilters}
                  className="ml-auto text-[10.5px] font-medium text-dim hover:text-hi cursor-pointer"
                >
                  Clear all
                </button>
              </div>
            )}
          </div>
          {viewTab === 'archived' && canArchiveVehicle ? (
            <div className="flex-1 overflow-auto">
              {archivedLoading ? (
                <div className="px-4 py-8 text-center text-[12px] text-dim">Loading archived vehicles…</div>
              ) : archivedError ? (
                <div role="alert" className="px-4 py-8 text-center text-[12px] text-rose-400">
                  {archivedError}{' '}
                  <button
                    type="button"
                    onClick={() => refreshArchivedVehicles().catch(() => {})}
                    className="underline cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : archivedVehicles.length === 0 ? (
                <div className="px-4 py-12 text-center text-[12px] text-dim">
                  No archived vehicles. Vehicles archived from the drawer will appear here and can be restored anytime.
                </div>
              ) : (
                <table className="w-full min-w-[700px] border-collapse">
                  <thead>
                    <tr>
                      {['Vehicle', 'Plate / IMEI', 'Hub / Location', 'Archived At', ''].map((h) => (
                        <th
                          key={h}
                          className="sticky top-0 z-10 border-b border-line-soft bg-panel px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-wide text-dim"
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {archivedVehicles.map((v) => (
                      <tr key={v.id} className="hover:bg-hover transition-colors">
                        <td className="border-b border-line-soft px-4 py-3">
                          <div className="text-[12.5px] font-semibold text-hi">{v.name || v.plate || v.id}</div>
                          <div className="text-[10.5px] text-dim">{v.model || v.type || '—'}</div>
                        </td>
                        <td className="border-b border-line-soft px-4 py-3 font-mono text-[11.5px] text-lo">
                          <div>{v.plate || '—'}</div>
                          <div className="text-[10px] text-dim">{v.deviceId || '—'}</div>
                        </td>
                        <td className="border-b border-line-soft px-4 py-3 text-[11.5px] text-lo">
                          {v.location || v.customerHubName || v.city || '—'}
                        </td>
                        <td className="border-b border-line-soft px-4 py-3 font-mono text-[11px] text-dim">
                          {v.archivedAt ? new Date(v.archivedAt).toLocaleString() : '—'}
                        </td>
                        <td className="border-b border-line-soft px-4 py-3 text-right">
                          <button
                            type="button"
                            data-action="restore-vehicle"
                            disabled={restoringId === v.id}
                            onClick={async () => {
                              setRestoringId(v.id)
                              try {
                                await restoreVehicle(v.id)
                              } finally {
                                setRestoringId(null)
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-3 py-1.5 text-[11px] font-semibold text-accent hover:bg-accent/20 disabled:opacity-50 cursor-pointer"
                          >
                            <RotateCw className="h-3 w-3" strokeWidth={2.2} />
                            {restoringId === v.id ? 'Restoring...' : 'Restore'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            <>
              <VehicleTable />
              {(vehiclesLoading || vehiclesError) && (
                <div role={vehiclesError ? 'alert' : 'status'} className={`border-t border-line-soft px-4 py-2 text-[11px] ${vehiclesError ? 'text-rose-400' : 'text-dim'}`}>
                  {vehiclesLoading ? 'Loading fleet vehicles…' : `Vehicle list could not be refreshed: ${vehiclesError}`}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
