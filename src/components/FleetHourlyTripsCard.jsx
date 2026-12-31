import { useEffect, useMemo, useState } from 'react'
import { BarChart3 } from './icons'
import { getDashboardHourlyTrips } from '../services/dashboard'

const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })

const formatDate = (value) => {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export default function FleetHourlyTripsCard() {
  const [timeFilter, setTimeFilter] = useState('7d')
  const [hubFilter, setHubFilter] = useState('all')
  const [hubOptions, setHubOptions] = useState([])
  const [hoveredBarIndex, setHoveredBarIndex] = useState(null)
  const [tripData, setTripData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    setLoadError(false)
    setHoveredBarIndex(null)
    getDashboardHourlyTrips(timeFilter, { hub: hubFilter, signal: controller.signal })
      .then((data) => {
        setTripData(data)
        if (Array.isArray(data?.hubs)) {
          setHubOptions(data.hubs)
        }
      })
      .catch((error) => { if (error.name !== 'AbortError') setLoadError(true) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [timeFilter, hubFilter])

  const chart = useMemo(() => {
    const list = (tripData?.buckets || []).map((bucket) => ({
      time: timeFilter === '7d' ? formatDate(bucket.label) : bucket.label,
      range: `${formatDate(bucket.from)} – ${formatDate(bucket.to)}`,
      trips: Number(bucket.count) || 0,
      distanceKm: Number(bucket.distanceKm) || 0,
    }))
    const maxVal = Math.max(1, ...list.map((item) => item.trips))
    const totalTrips = list.reduce((total, item) => total + item.trips, 0)
    const totalDistanceKm = tripData?.totalDistanceKm != null
      ? Number(tripData.totalDistanceKm) || 0
      : list.reduce((total, item) => total + item.distanceKm, 0)
    const peakItem = list.reduce((peak, item) => !peak || item.trips > peak.trips ? item : peak, null)
    return { list, maxVal, totalTrips, totalDistanceKm, peakItem }
  }, [tripData, timeFilter])

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft bg-panel/60 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg border border-accent/30 bg-accent/15 text-accent shadow-2xs">
            <BarChart3 className="h-3.5 w-3.5" strokeWidth={2.2} />
          </div>
          <span className="font-display text-sm font-bold text-hi">Trips Stats</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <select
            aria-label="Filter trips by hub"
            value={hubFilter}
            onChange={(e) => setHubFilter(e.target.value)}
            className="rounded-lg border border-line bg-panel-2 px-2 py-1 text-[11px] font-medium text-hi shadow-2xs focus:border-accent/50 focus:outline-hidden cursor-pointer max-w-[140px] truncate"
          >
            <option value="all">All Hubs</option>
            {hubOptions.map((hub) => (
              <option key={hub} value={hub}>{hub}</option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1 rounded-lg border border-line bg-panel-2 p-0.5 text-[11px] font-medium shadow-2xs">
            {[{ id: '7d', label: '7 Days' }, { id: '30d', label: '30 Days' }].map((tab) => (
              <button key={tab.id} type="button" onClick={() => setTimeFilter(tab.id)}
                className={`rounded-md px-2.5 py-0.75 transition-all cursor-pointer ${timeFilter === tab.id ? 'bg-accent/15 text-accent font-semibold shadow-xs' : 'text-lo hover:text-hi hover:bg-hover'}`}>
                {tab.label}
              </button>
            ))}
          </div>
          {chart.peakItem && (
            <span className="inline-flex items-center gap-1 rounded-md border border-accent/25 bg-accent/10 px-2 py-0.5 font-mono text-[10px] font-medium text-accent">
              ⚡ Peak: {chart.peakItem.trips} Trips ({chart.peakItem.time})
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div className="my-auto pt-2">
          <div className="relative">
            {hoveredBarIndex !== null && chart.list[hoveredBarIndex] && (
              <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-20 rounded-md border border-line bg-panel-2 px-2.5 py-1 text-center shadow-lg pointer-events-none animate-fadeIn whitespace-nowrap">
                <div className="font-mono text-[11px] font-bold text-hi">
                  {chart.list[hoveredBarIndex].trips} Trips Completed · {numberFormat.format(chart.list[hoveredBarIndex].distanceKm)} km
                </div>
                <div className="text-[9.5px] font-mono text-accent">{chart.list[hoveredBarIndex].range}</div>
              </div>
            )}

            <div className="grid gap-1 sm:gap-3 h-36 items-end pb-1 relative z-10 border-b border-line-soft" style={{ gridTemplateColumns: `repeat(${chart.list.length || (timeFilter === '7d' ? 7 : 5)}, minmax(0, 1fr))` }}>
              {chart.list.map((item, idx) => {
                const isHovered = hoveredBarIndex === idx
                const isPeak = item === chart.peakItem
                return (
                  <div key={`${item.time}-${idx}`} onMouseEnter={() => setHoveredBarIndex(idx)} onMouseLeave={() => setHoveredBarIndex(null)}
                    className="group relative flex h-full flex-col justify-end items-center cursor-pointer">
                    <div style={{ height: `${Math.max(8, Math.round((item.trips / chart.maxVal) * 100))}%` }}
                      className={`w-full rounded-t-md transition-all duration-200 ${isHovered ? 'bg-gradient-to-t from-accent to-emerald-400 shadow-md shadow-accent/20' : isPeak ? 'bg-gradient-to-t from-accent/90 to-accent' : 'bg-gradient-to-t from-panel-2 to-accent/60 hover:from-accent/70 hover:to-accent'}`} />
                  </div>
                )
              })}
            </div>

            <div className="mt-2.5 grid gap-1 sm:gap-3 text-center text-[9px] sm:text-[10.5px] font-mono text-dim" style={{ gridTemplateColumns: `repeat(${chart.list.length || (timeFilter === '7d' ? 7 : 5)}, minmax(0, 1fr))` }}>
              {chart.list.map((item, idx) => <span key={`${item.time}-${idx}`} className={hoveredBarIndex === idx ? 'font-bold text-accent' : ''}>{item.time}</span>)}
            </div>
            {(loading || loadError || (!chart.list.length && !loading)) && (
              <div className="absolute inset-0 flex items-center justify-center bg-panel/80 text-xs text-dim">
                {loading ? 'Loading trip data…' : loadError ? 'Trip data is unavailable' : 'No trip data for this period'}
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft/50 pt-2.5 font-mono text-[11px]">
          <span className="text-dim">Total Completed: <strong className="text-hi">{chart.totalTrips} Trips</strong></span>
          <span className="text-dim">Total Distance: <strong className="text-hi">{numberFormat.format(chart.totalDistanceKm)} km</strong></span>
          <span className="text-dim">Avg Rate: <strong className="text-accent">{chart.list.length ? (chart.totalTrips / chart.list.length).toFixed(1) : '0.0'} trips/{timeFilter === '7d' ? 'day' : 'week'}</strong></span>
        </div>
      </div>
    </div>
  )
}
