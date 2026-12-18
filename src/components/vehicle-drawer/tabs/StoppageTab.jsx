import { useState, useMemo } from 'react'
import {
  MapPin,
  Clock,
  Search,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  Pause,
  BatteryMedium,
} from '../../icons'

function toFiniteNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

function getDrainInfo(stoppage) {
  const startSoc = toFiniteNumber(
    stoppage?.startSoc ?? stoppage?.startBatteryPct ?? stoppage?.startBattery
  )
  const endSoc = toFiniteNumber(
    stoppage?.endSoc ?? stoppage?.endBatteryPct ?? stoppage?.endBattery
  )
  const explicitDrain = toFiniteNumber(
    stoppage?.drainPct ?? stoppage?.batteryDrainPct ?? stoppage?.batteryDrain
  )

  const drainPct =
    explicitDrain !== null
      ? explicitDrain
      : startSoc !== null && endSoc !== null
        ? Math.max(0, Number((startSoc - endSoc).toFixed(1)))
        : null

  return { startSoc, endSoc, drainPct }
}

function getDrainBadgeClass(drainPct) {
  if (drainPct === null) return 'border-line bg-panel-2 text-lo'
  if (drainPct <= 0) return 'border-green/30 bg-green/10 text-green'
  if (drainPct >= 5) return 'border-red/30 bg-red/10 text-red'
  return 'border-amber/30 bg-amber/10 text-amber'
}

export default function StoppageTab({ selectedVehicle, stoppages = [], loading = false }) {
  const [search, setSearch] = useState('')
  const [filterPeriod, setFilterPeriod] = useState('all') // 'all' | 'today' | 'yesterday' | 'week'
  const [expandedStopId, setExpandedStopId] = useState(null)

  const filteredStoppages = useMemo(() => {
    return stoppages.filter((s) => {
      if (filterPeriod === 'today' && s.period !== 'today') return false
      if (filterPeriod === 'yesterday' && s.period !== 'yesterday') return false
      if (filterPeriod === 'week' && !['today', 'yesterday', 'week'].includes(s.period)) return false

      if (!search.trim()) return true
      const q = search.toLowerCase()
      return (
        String(s.locationName || s.location || '').toLowerCase().includes(q) ||
        String(s.address || '').toLowerCase().includes(q) ||
        String(s.startTime || s.checkIn || '').toLowerCase().includes(q) ||
        String(s.endTime || s.checkOut || '').toLowerCase().includes(q) ||
        String(s.dateLabel || s.date || '').toLowerCase().includes(q)
      )
    })
  }, [stoppages, filterPeriod, search])

  const totalDrainPct = useMemo(() => {
    const sum = filteredStoppages.reduce((acc, s) => {
      const { drainPct } = getDrainInfo(s)
      return acc + (drainPct !== null ? drainPct : 0)
    }, 0)
    return Number(sum.toFixed(1))
  }, [filteredStoppages])

  const handleExportCSV = () => {
    const csvData = [
      ['Stoppage ID', 'Location Name', 'Start Time', 'End Time', 'Duration', 'Start Battery (%)', 'End Battery (%)', 'Battery Drain (%)', 'Address'],
      ...filteredStoppages.map((s) => {
        const { startSoc, endSoc, drainPct } = getDrainInfo(s)
        return [
          s.id || '',
          s.locationName || s.location || '',
          s.startTime || s.checkIn || '',
          s.endTime || s.checkOut || '',
          s.duration || '',
          startSoc !== null ? `${startSoc}%` : '',
          endSoc !== null ? `${endSoc}%` : '',
          drainPct !== null ? `${drainPct}%` : '',
          s.address || '',
        ]
      }),
    ]
      .map((row) => row.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(','))
      .join('\n')

    const blob = new Blob([csvData], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `stoppage_logs_${selectedVehicle?.name || 'vehicle'}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  const toggleStop = (id) => {
    setExpandedStopId((prev) => (prev === id ? null : id))
  }

  return (
    <div data-component="StoppageTab" data-slot="stoppage-sessions" className="flex flex-col min-h-full">
      {/* 1. Header Summary KPI Strip */}
      <div className="flex items-center justify-between border-b border-line-soft bg-panel px-5 py-3">
        <div className="flex items-center gap-2 min-w-0">
          <span className="flex h-5 w-5 items-center justify-center rounded-md border border-accent/30 bg-accent/10 text-accent shrink-0">
            <Pause className="h-3 w-3" strokeWidth={2.5} />
          </span>
          <div className="min-w-0">
            <div className="font-display text-[13px] font-bold text-hi truncate">
              Stoppage History
            </div>
            <div className="font-mono text-[10px] text-dim truncate">
              Location Stops &amp; Battery Drain
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 font-mono text-[10.5px] shrink-0">
          <span className="rounded-md border border-line-soft bg-panel-2 px-2 py-0.5 text-dim">
            <strong className="text-hi font-semibold tabular-nums">{filteredStoppages.length}</strong> Stops
          </span>
        </div>
      </div>

      {/* 2. Filter Tabs & Search Bar */}
      <div className="border-b border-line-soft bg-panel-2/30 px-4 py-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-panel p-0.5 text-[11px] font-medium shadow-2xs">
            {[
              { id: 'all', label: 'All' },
              { id: 'today', label: 'Today' },
              { id: 'yesterday', label: 'Yesterday' },
              { id: 'week', label: 'Past 7 Days' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                data-action="filter-stoppage-period"
                onClick={() => setFilterPeriod(tab.id)}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  filterPeriod === tab.id
                    ? 'bg-accent/15 text-accent font-semibold shadow-xs'
                    : 'text-lo hover:text-hi hover:bg-hover'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            data-action="export-stoppage-csv"
            onClick={handleExportCSV}
            title="Export Stoppage CSV"
            className="flex items-center gap-1 rounded-lg border border-line bg-panel px-2.5 py-1 text-[11px] font-medium text-lo hover:text-hi hover:bg-hover transition-colors cursor-pointer shrink-0 shadow-2xs"
          >
            <Download className="h-3 w-3" />
            <span>CSV</span>
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-dim" />
          <input
            type="text"
            placeholder="Search by location name or time..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-lg border border-line bg-panel pl-8 pr-3 py-1.5 text-[11.5px] text-hi placeholder:text-dim outline-none focus:border-accent/60 transition-colors"
          />
        </div>
      </div>

      {/* 3. Stoppage Cards List */}
      <div className="flex-1 overflow-y-auto px-4 py-3 space-y-2.5 bg-panel-2/15">
        {filteredStoppages.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Pause className="h-8 w-8 text-dim mb-2 opacity-50" />
            <p className="text-[12.5px] font-medium text-hi">
              {loading ? 'Loading stoppage records…' : 'No stoppage records found'}
            </p>
            {!loading && (
              <p className="text-[11px] text-dim mt-0.5">
                Try selecting another filter or clear your search.
              </p>
            )}
          </div>
        ) : (
          filteredStoppages.map((stop) => {
            const isExpanded = expandedStopId === stop.id
            const locationLabel = stop.locationName || stop.location || stop.address || 'Unknown Location'
            const startTime = stop.startTime || stop.checkIn || '—'
            const endTime = stop.endTime || stop.checkOut || (stop.isCurrent ? 'Ongoing' : '—')
            const { startSoc, endSoc, drainPct } = getDrainInfo(stop)
            const mapsUrl =
              stop.lat != null && stop.lon != null
                ? `https://www.google.com/maps/search/?api=1&query=${stop.lat},${stop.lon}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stop.address || locationLabel)}`

            return (
              <div
                key={stop.id}
                className={`rounded-xl border bg-panel transition-all duration-150 shadow-xs overflow-hidden ${
                  stop.isCurrent
                    ? 'border-accent/60 ring-1 ring-accent/20'
                    : isExpanded
                      ? 'border-line'
                      : 'border-line-soft hover:border-line'
                }`}
              >
                {/* Card Header (Clickable) */}
                <div
                  data-action="toggle-stoppage-session"
                  onClick={() => toggleStop(stop.id)}
                  className="p-3.5 cursor-pointer hover:bg-panel-2/40 transition-colors select-none"
                >
                  {/* Row 1: Location Name & Date/Status */}
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <MapPin className="h-3.5 w-3.5 text-accent shrink-0" strokeWidth={2.2} />
                      <span className="font-display text-[13px] font-bold text-hi truncate">
                        {locationLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {stop.isCurrent ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-2 py-0.5 text-[9.5px] font-bold text-accent border border-accent/30 font-mono">
                          <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />
                          Active Stop
                        </span>
                      ) : (stop.dateLabel || stop.date) ? (
                        <span className="text-[10px] font-mono text-dim">
                          {stop.dateLabel || stop.date}
                        </span>
                      ) : null}

                      <div className="flex h-5 w-5 items-center justify-center rounded text-dim">
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Row 2: Stop Start & End Time + Duration */}
                  <div className="flex items-center justify-between text-[11px] font-mono text-lo mb-2">
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3 w-3 text-dim shrink-0" />
                      <span>{startTime} → {endTime}</span>
                    </div>
                    {stop.duration && (
                      <span className="font-semibold text-hi tabular-nums">
                        {stop.duration}
                      </span>
                    )}
                  </div>

                  {/* Row 3: Start/End Battery % & Drain % */}
                  <div className="flex items-center justify-between border-t border-line-soft/40 pt-2 text-[10.5px] font-mono">
                    <div className="flex items-center gap-1.5 tabular-nums text-lo">
                      <BatteryMedium className="h-3.5 w-3.5 text-dim shrink-0" />
                      <span>Battery:</span>
                      <strong className="text-hi font-semibold">
                        {startSoc !== null ? `${startSoc}%` : '—'}
                      </strong>
                      <span className="text-dim">→</span>
                      <strong className="text-hi font-semibold">
                        {endSoc !== null ? `${endSoc}%` : '—'}
                      </strong>
                    </div>

                    <span
                      className={`inline-flex items-center rounded border px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${getDrainBadgeClass(drainPct)}`}
                    >
                      {drainPct === null
                        ? '— drain'
                        : drainPct <= 0
                          ? '0% drain'
                          : `-${drainPct}% drain`}
                    </span>
                  </div>
                </div>

                {/* Expandable Details */}
                {isExpanded && (
                  <div className="border-t border-line-soft bg-panel-2/40 p-3.5 space-y-2.5 text-[11px]">
                    <div className="grid grid-cols-3 gap-2">
                      <div className="rounded-lg border border-line-soft bg-panel p-2.5">
                        <div className="text-[9.5px] font-mono uppercase text-dim mb-0.5">
                          Start Battery
                        </div>
                        <div className="font-mono text-hi font-semibold tabular-nums">
                          {startSoc !== null ? `${startSoc}%` : '—'}
                        </div>
                      </div>

                      <div className="rounded-lg border border-line-soft bg-panel p-2.5">
                        <div className="text-[9.5px] font-mono uppercase text-dim mb-0.5">
                          End Battery
                        </div>
                        <div className="font-mono text-hi font-semibold tabular-nums">
                          {endSoc !== null ? `${endSoc}%` : '—'}
                        </div>
                      </div>

                      <div className="rounded-lg border border-line-soft bg-panel p-2.5">
                        <div className="text-[9.5px] font-mono uppercase text-dim mb-0.5">
                          Battery Drain
                        </div>
                        <div
                          className={`font-mono font-semibold tabular-nums ${
                            drainPct === null
                              ? 'text-lo'
                              : drainPct <= 0
                                ? 'text-green'
                                : drainPct >= 5
                                  ? 'text-red'
                                  : 'text-amber'
                          }`}
                        >
                          {drainPct === null
                            ? '—'
                            : drainPct <= 0
                              ? '0%'
                              : `-${drainPct}%`}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-lg border border-line-soft bg-panel p-2.5">
                      <div className="text-[9.5px] font-mono uppercase text-dim mb-1">
                        Location &amp; Address
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-hi font-medium truncate">
                          {stop.address || locationLabel}
                        </div>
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
        <span>{filteredStoppages.length} stoppages displayed</span>
        <span className="tabular-nums">Total Drain: -{totalDrainPct}%</span>
      </div>
    </div>
  )
}
