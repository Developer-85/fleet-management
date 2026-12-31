import { useState, useMemo, useRef } from 'react'
import {
  MapPin,
  Clock,
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Lock,
  ExternalLink,
  Calendar,
  BatteryMedium,
} from '../../icons'

function parseDurationMinutes(durationStr) {
  if (!durationStr || typeof durationStr !== 'string') return null
  let totalMinutes = 0
  let matched = false
  const hourMatch = durationStr.match(/(\d+(?:\.\d+)?)\s*h/i)
  const minMatch = durationStr.match(/(\d+(?:\.\d+)?)\s*m/i)
  if (hourMatch) {
    totalMinutes += Number(hourMatch[1]) * 60
    matched = true
  }
  if (minMatch) {
    totalMinutes += Number(minMatch[1])
    matched = true
  }
  return matched ? totalMinutes : null
}

function getVisitCount(session) {
  return session?.visitCount ?? session?.parkCount ?? 1
}

function getIstDateString(offsetDays = 0) {
  const date = new Date(Date.now() + offsetDays * 86_400_000)
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(date)
}

function getSessionIsoDate(session) {
  if (session?.date && /^\d{4}-\d{2}-\d{2}$/.test(session.date)) return session.date
  const rawTs = session?.startedAt || session?._startAt
  if (rawTs) {
    const parsed = new Date(rawTs)
    if (!Number.isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(parsed)
    }
  }
  const checkInMatch = String(session?.checkIn || '').match(/^(\d{4}-\d{2}-\d{2})/)
  if (checkInMatch) return checkInMatch[1]
  if (session?.period === 'today') return getIstDateString(0)
  if (session?.period === 'yesterday') return getIstDateString(-1)
  return ''
}

function getDrainNumeric(session) {
  if (session?.drainPercent !== undefined && session?.drainPercent !== null) {
    const num = Number.parseFloat(String(session.drainPercent).replace('%', ''))
    if (Number.isFinite(num)) return num
  }
  if (session?.startSoc != null && session?.endSoc != null) {
    return Number((session.endSoc - session.startSoc).toFixed(1))
  }
  return null
}

function getDrainBadgeClass(drainNum, isCharging = false) {
  if (drainNum === null) return 'border-line bg-panel-2 text-lo'
  if (drainNum > 0 || isCharging) return 'border-green/30 bg-green/10 text-green'
  if (drainNum === 0) return 'border-line bg-panel-2 text-lo'
  if (drainNum <= -5) return 'border-red/30 bg-red/10 text-red'
  return 'border-amber/30 bg-amber/10 text-amber'
}

function getDrainShortLabel(session) {
  const drainNum = getDrainNumeric(session)
  if (drainNum === null) return session?.drainPercent || '—'
  if (drainNum > 0) return `Charged +${drainNum}%`
  if (drainNum < 0) return `Drain ${Math.abs(drainNum)}%`
  return session?.charging ? 'Charged 0%' : '0% (No change)'
}

function getDrainTitle(session) {
  const drainNum = getDrainNumeric(session)
  if (drainNum > 0 || session?.charging) return 'Battery Charged (%)'
  if (drainNum < 0) return 'Battery Drain (%)'
  return 'Battery Change (%)'
}

export default function ParkingTab({ selectedVehicle, sessions = [], loading = false }) {
  const [filterPeriod, setFilterPeriod] = useState('today') // 'today' | 'yesterday' | 'custom'
  const [customDate, setCustomDate] = useState('')
  const [expandedSessionId, setExpandedSessionId] = useState(null)
  const dateInputRef = useRef(null)

  const parkingSessions = sessions

  // Filtered sessions (Today, Yesterday, or specific Date)
  const filteredSessions = useMemo(() => {
    return parkingSessions.filter((s) => {
      if (filterPeriod === 'today') return s.period === 'today'
      if (filterPeriod === 'yesterday') return s.period === 'yesterday'
      if (filterPeriod === 'custom' && customDate) {
        return getSessionIsoDate(s) === customDate
      }
      return true
    })
  }, [parkingSessions, filterPeriod, customDate])

  const avgDwellLabel = useMemo(() => {
    const durations = filteredSessions
      .map((s) => parseDurationMinutes(s.duration))
      .filter((m) => m !== null)
    if (durations.length === 0) return '—'
    const avgMin = Math.round(durations.reduce((sum, m) => sum + m, 0) / durations.length)
    if (avgMin < 60) return `~${avgMin}m`
    return `~${(avgMin / 60).toFixed(1)}h`
  }, [filteredSessions])

  const getSecurityState = (session) => {
    if (session.securityState) return session.securityState
    if (session.isCurrent) {
      if (selectedVehicle?.locked === true) return 'Locked'
      if (selectedVehicle?.locked === false) return 'Unlocked'
      return 'Parked (Active)'
    }
    return session.status || 'Completed'
  }

  const getDrainDisplay = (session) => {
    const shortLabel = getDrainShortLabel(session)
    if (session.drainRate) {
      return `${session.drainRate} (${shortLabel})`
    }
    if (session.startSoc != null && session.endSoc != null) {
      return `${shortLabel} (${session.startSoc}% → ${session.endSoc}%)`
    }
    return shortLabel
  }

  const handleExportCSV = () => {
    const csvData = [
      ['Session ID', 'Location / Bay', 'Depot Name', 'Total Visits Here', 'Check In', 'Check Out', 'Dwell Duration', 'Battery Delta', 'Status', 'Security'],
      ...filteredSessions.map((s) => [
        s.id || '',
        s.location || '',
        s.depotName || '',
        getVisitCount(s),
        s.checkIn || '',
        s.checkOut || '',
        s.duration || '',
        s.drainPercent || '',
        s.status || '',
        getSecurityState(s),
      ]),
    ]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob([csvData], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `parking_logs_${selectedVehicle?.name || 'vehicle'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const toggleSession = (id) => {
    setExpandedSessionId((prev) => (prev === id ? null : id))
  }

  return (
    <div data-component="ParkingTab" data-slot="parking-sessions" className="flex flex-col min-h-full">
      {/* 1. Header Summary KPI Strip */}
      <div className="flex items-center justify-between border-b border-line-soft bg-panel px-5 py-3">
        <div className="flex items-center gap-2">
          <span className="flex h-5 w-5 items-center justify-center rounded-md border border-accent/30 bg-accent/10 text-accent">
            <MapPin className="h-3 w-3" strokeWidth={2.5} />
          </span>
          <div>
            <div className="font-display text-[13px] font-bold text-hi">
              Parking Session History
            </div>
            <div className="font-mono text-[10px] text-dim">
              Location Dwell &amp; Battery Drain
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10.5px]">
          <span className="rounded-md border border-line-soft bg-panel-2 px-2 py-0.5 text-dim">
            <strong className="text-hi font-semibold">{filteredSessions.length}</strong> Locations
          </span>
        </div>
      </div>

      {/* 2. Date Filter Tabs (Today, Yesterday, Date) + CSV */}
      <div className="border-b border-line-soft bg-panel-2/30 px-4 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-panel p-0.5 text-[11px] font-medium shadow-2xs">
            {[
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-action="filter-parking-period"
                onClick={() => {
                  setFilterPeriod(tab.id)
                  setCustomDate('')
                }}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  filterPeriod === tab.id
                    ? 'bg-accent/15 text-accent font-semibold shadow-xs'
                    : 'text-lo hover:text-hi hover:bg-hover'
                }`}
              >
                {tab.label}
              </button>
            ))}

            <div className="relative shrink-0">
              <button
                type="button"
                data-action="filter-parking-date"
                onClick={() => {
                  if (dateInputRef.current) {
                    if (typeof dateInputRef.current.showPicker === 'function') {
                      dateInputRef.current.showPicker()
                    } else {
                      dateInputRef.current.focus()
                      dateInputRef.current.click()
                    }
                  }
                }}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  filterPeriod === 'custom'
                    ? 'bg-accent/15 text-accent font-semibold shadow-xs'
                    : 'text-lo hover:text-hi hover:bg-hover'
                }`}
              >
                <Calendar className="h-3 w-3" strokeWidth={2} />
                <span>{filterPeriod === 'custom' && customDate ? customDate : 'Date'}</span>
              </button>
              <input
                ref={dateInputRef}
                type="date"
                value={customDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setCustomDate(e.target.value)
                    setFilterPeriod('custom')
                  }
                }}
                className="absolute inset-0 opacity-0 pointer-events-none w-0 h-0"
                tabIndex={-1}
              />
            </div>
          </div>

          {/* CSV Export Button */}
          <button
            type="button"
            data-action="export-parking-csv"
            onClick={handleExportCSV}
            title="Export Parking CSV"
            className="flex items-center gap-1 rounded-lg border border-line bg-panel px-2.5 py-1 text-[11px] font-medium text-lo hover:text-hi hover:bg-hover transition-colors cursor-pointer shrink-0 shadow-2xs"
          >
            <Download className="h-3 w-3" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* 3. Dwell Logs List with Google Maps Links & Visit Frequency */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 bg-panel-2/15">
        {filteredSessions.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <MapPin className="h-8 w-8 text-dim mb-2 opacity-50" />
            <p className="text-[12.5px] font-medium text-hi">
              {loading ? 'Loading parking sessions…' : 'No parking records found'}
            </p>
            {!loading && (
              <p className="text-[11px] text-dim mt-0.5">
                Try selecting Yesterday or another Date.
              </p>
            )}
          </div>
        ) : (
          filteredSessions.map((session) => {
            const isExpanded = expandedSessionId === session.id
            const visitCount = getVisitCount(session)
            const drainNum = getDrainNumeric(session)
            const hasCoords = session.lat != null && session.lon != null
            const mapsUrl = hasCoords
              ? `https://www.google.com/maps/search/?api=1&query=${session.lat},${session.lon}`
              : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(session.address || session.location || '')}`

            return (
              <div
                key={session.id}
                className={`rounded-xl border bg-panel transition-all duration-150 shadow-xs overflow-hidden ${
                  session.isCurrent
                    ? 'border-accent/60 ring-1 ring-accent/20'
                    : isExpanded
                      ? 'border-line hover:border-line'
                      : 'border-line-soft hover:border-line'
                }`}
              >
                {/* Session Card Header (Clickable - Option 1: No Time Range) */}
                <div
                  data-action="toggle-parking-session"
                  onClick={() => toggleSession(session.id)}
                  className="p-3.5 cursor-pointer hover:bg-panel-2/40 transition-colors select-none"
                >
                  {/* Row 1: Location & Status Badge */}
                  <div className="flex items-center justify-between gap-1 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MapPin className="h-3.5 w-3.5 text-accent shrink-0" strokeWidth={2.2} />
                      <span className="font-display text-[13px] font-bold text-hi truncate">
                        {session.location}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {session.isCurrent ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[9.5px] font-bold text-accent border border-accent/30 font-mono">
                          <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                          Currently Parked
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono text-dim">
                          <Check className="h-3 w-3 text-green" />
                          Completed
                        </span>
                      )}

                      <div className="flex h-5 w-5 items-center justify-center rounded text-dim">
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Total Dwell Duration & Battery Drain % */}
                  <div className="flex items-center justify-between text-[11px] font-mono text-lo mb-2">
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3 w-3 text-dim" />
                      <span className="font-semibold text-hi tabular-nums">
                        {session.duration || '—'}
                      </span>
                      {visitCount > 1 && (
                        <span className="text-[10px] text-dim">total</span>
                      )}
                    </div>

                    <span className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${getDrainBadgeClass(drainNum, session.charging)}`}>
                      <BatteryMedium className="h-3 w-3" />
                      <span>{getDrainShortLabel(session)}</span>
                    </span>
                  </div>

                  {/* Row 3: Parking Frequency & Google Maps Link */}
                  <div className="flex items-center justify-between border-t border-line-soft/40 pt-2 text-[10.5px] font-mono">
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded bg-accent/10 border border-accent/25 px-1.5 py-0.25 text-[10px] font-semibold text-accent">
                        <span>📍 Parked {visitCount} {visitCount === 1 ? 'time' : 'times'} here</span>
                      </span>
                    </div>

                    <a
                      href={mapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 text-dim hover:text-green transition-colors cursor-pointer group"
                      title="Open in Google Maps"
                    >
                      <span className="group-hover:underline">Google Maps</span>
                      <ExternalLink className="h-3 w-3 group-hover:text-green" />
                    </a>
                  </div>
                </div>

                {/* Expandable Location & Battery Details */}
                {isExpanded && (
                  <div className="border-t border-line-soft bg-panel-2/40 p-3.5 space-y-2.5 text-[11px] animate-fadeIn">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-lg border border-line-soft bg-panel p-2.5">
                        <div className="text-[9.5px] font-mono uppercase text-dim mb-0.5">
                          {getDrainTitle(session)}
                        </div>
                        <div className="font-mono text-hi font-semibold">
                          {getDrainDisplay(session)}
                        </div>
                      </div>

                      <div className="rounded-lg border border-line-soft bg-panel p-2.5">
                        <div className="text-[9.5px] font-mono uppercase text-dim mb-0.5">
                          Security State
                        </div>
                        <div className="font-mono text-emerald-400 font-semibold flex items-center gap-1">
                          <Lock className="h-2.5 w-2.5" />
                          {getSecurityState(session)}
                        </div>
                      </div>

                      {Array.isArray(session.visits) && session.visits.length > 1 ? (
                        <div className="rounded-lg border border-line-soft bg-panel p-2.5 col-span-2 space-y-1.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[9.5px] font-mono uppercase text-dim">
                              Individual Stops Here ({session.visits.length})
                            </span>
                            <span className="font-mono text-[10px] text-accent font-semibold">
                              Total: {session.duration || '—'}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {session.visits.map((visit, idx) => {
                              const visitDrain = getDrainNumeric(visit)
                              return (
                                <div
                                  key={visit.id || idx}
                                  className="flex items-center justify-between gap-2 border-t border-line-soft/60 pt-1.5 font-mono text-[10.5px]"
                                >
                                  <span className="text-hi truncate">
                                    #{idx + 1}: {visit.checkIn || '—'} → {visit.checkOut || '—'} ({visit.duration || '—'})
                                  </span>
                                  <span className={`shrink-0 rounded border px-1.5 py-0.25 text-[9.5px] font-semibold ${getDrainBadgeClass(visitDrain)}`}>
                                    {getDrainShortLabel(visit)}
                                  </span>
                                </div>
                              )
                            })}
                          </div>
                        </div>
                      ) : (
                        <div className="rounded-lg border border-line-soft bg-panel p-2.5 col-span-2">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-[9.5px] font-mono uppercase text-dim">
                              Parking Time
                            </span>
                            <span className="font-mono text-[10px] text-accent font-semibold">
                              Total Visits: {visitCount}
                            </span>
                          </div>
                          <div className="flex items-center justify-between font-mono text-hi">
                            <span>{session.checkIn || '—'} → {session.checkOut || '—'}</span>
                            <span className="text-dim">{session.duration || '—'}</span>
                          </div>
                        </div>
                      )}

                      <div className="rounded-lg border border-line-soft bg-panel p-2.5 col-span-2 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[9.5px] font-mono uppercase text-dim">
                            Location Details
                          </span>
                          <a
                            href={mapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-accent hover:text-green shrink-0 transition-colors"
                          >
                            <span>View Map</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                        <div className="text-hi font-medium">
                          {session.address || (session.depotName && session.depotName !== session.location
                            ? `${session.depotName} — ${session.location}`
                            : session.location) || 'Location unavailable'}
                        </div>
                        {hasCoords && (
                          <div className="font-mono text-[10px] text-dim">
                            GPS: {Number(session.lat).toFixed(4)}, {Number(session.lon).toFixed(4)}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* 4. Footer */}
      <div className="flex items-center justify-between border-t border-line-soft px-4 py-2.5 bg-panel-2/40 shrink-0 font-mono text-[10.5px] text-dim">
        <span>{filteredSessions.length} locations displayed</span>
        <span>Avg Dwell: {avgDwellLabel}</span>
      </div>
    </div>
  )
}
