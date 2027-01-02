import { useEffect, useMemo, useState } from 'react'
import { BarChart3, Gauge, TrendingUp } from '../../icons'
import { vehiclesApi } from '../../../services/vehicles'

const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
const odoFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

const formatMonthLabel = (monthKey) => {
  if (!monthKey) return ''
  const [year, month] = monthKey.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, 1))
  return Number.isNaN(date.getTime())
    ? monthKey
    : date.toLocaleDateString(undefined, { month: 'short', year: 'numeric', timeZone: 'UTC' })
}

const formatDayDate = (dateKey) => {
  if (!dateKey) return ''
  const date = new Date(`${dateKey}T00:00:00`)
  return Number.isNaN(date.getTime())
    ? dateKey
    : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

const currentIstMonth = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()).slice(0, 7)

export default function DistanceTab({ selectedVehicle }) {
  const vehicleId = selectedVehicle?.id || selectedVehicle?.vehicleId
  const [filterValue, setFilterValue] = useState(() => currentIstMonth())
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [hoveredIdx, setHoveredIdx] = useState(null)

  useEffect(() => {
    if (!vehicleId) return undefined
    const controller = new AbortController()
    setLoading(true)
    setError('')
    setHoveredIdx(null)

    const params = filterValue === '30d'
      ? { period: '30d', signal: controller.signal }
      : { month: filterValue, signal: controller.signal }

    vehiclesApi.dailyDistance(vehicleId, params)
      .then((res) => setData(res))
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err.message || 'Unable to load daily distance')
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [vehicleId, filterValue])

  const targetKm = data?.targetKm ?? 3000
  const totalDistanceKm = Number(data?.totalDistanceKm) || 0
  const averageDailyKm = Number(data?.averageDailyKm) || 0
  const targetPct = Math.min(100, Math.round((totalDistanceKm / targetKm) * 100))
  const remainingKm = Math.max(0, Number((targetKm - totalDistanceKm).toFixed(1)))
  const dailyPaceTarget = 100 // 3,000 km / 30 days

  const days = useMemo(() => data?.days || [], [data])
  const maxVal = useMemo(() => {
    const peak = Math.max(10, ...days.map((d) => Number(d.distanceKm) || 0))
    return Math.max(peak, dailyPaceTarget)
  }, [days])

  const comparison = data?.comparison || null
  const hasEstimatedDays = useMemo(() => days.some((d) => d.isEstimated), [days])
  const paceLineBottomPct = Math.min(100, Math.round((dailyPaceTarget / maxVal) * 100))

  return (
    <div data-component="DistanceTab" className="flex flex-col gap-3.5 p-4">
      {/* Header & Month / 30-Day Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft pb-3">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-accent/25 bg-accent/15 text-accent">
            <BarChart3 className="h-3.5 w-3.5" strokeWidth={2.2} />
          </div>
          <div>
            <div className="font-display text-xs font-bold text-hi">Daily Distance (12 AM Odometer)</div>
            <div className="text-[10px] text-dim">Daily km run computed from 12:00 AM IST odometer</div>
          </div>
        </div>

        <select
          aria-label="Filter distance by month"
          value={filterValue}
          onChange={(e) => setFilterValue(e.target.value)}
          className="rounded-lg border border-line bg-panel-2 px-2.5 py-1.5 text-[11px] font-medium text-hi focus:border-accent/50 focus:outline-hidden cursor-pointer"
        >
          <option value="30d">Last 30 Days</option>
          {(data?.availableMonths || [currentIstMonth()]).map((m) => (
            <option key={m} value={m}>
              {formatMonthLabel(m)} {m === currentIstMonth() ? '(Current)' : ''}
            </option>
          ))}
        </select>
      </div>

      {/* KPI & 3,000 km Target Progress */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-panel-2/50 p-3">
          <div className="flex items-center justify-between text-[10.5px] text-dim">
            <span>{filterValue === '30d' ? '30-Day Total Run' : `${formatMonthLabel(filterValue)} Total Run`}</span>
            {comparison && (
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  comparison.trend === 'increase'
                    ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                    : comparison.trend === 'decrease'
                      ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                      : 'bg-panel text-dim border border-line'
                }`}
              >
                {comparison.trend === 'increase' ? '▲' : comparison.trend === 'decrease' ? '▼' : '•'}{' '}
                {comparison.deltaKm >= 0 ? '+' : ''}
                {numberFormat.format(comparison.deltaKm)} km
                {comparison.deltaPct !== null ? ` (${comparison.deltaPct >= 0 ? '+' : ''}${comparison.deltaPct}%)` : ''}
              </span>
            )}
          </div>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-display text-2xl font-bold text-hi tabular-nums">
              {numberFormat.format(totalDistanceKm)}
            </span>
            <span className="font-mono text-xs text-dim">km</span>
          </div>
          {comparison && (
            <div className="mt-1 text-[10px] text-dim font-mono">
              vs {formatMonthLabel(comparison.previousMonth)} (days 1–{comparison.comparedUpToDay}):{' '}
              <span className="text-lo">{numberFormat.format(comparison.previousPaceKm)} km</span>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-line bg-panel-2/50 p-3">
          <div className="flex items-center justify-between text-[10.5px] text-dim">
            <span>Monthly Target ({odoFormat.format(targetKm)} km)</span>
            <span className={`font-mono font-semibold ${totalDistanceKm >= targetKm ? 'text-emerald-400' : 'text-accent'}`}>
              {totalDistanceKm >= targetKm ? 'Target Achieved' : `${targetPct}%`}
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-panel border border-line-soft">
            <div
              className={`h-full transition-all duration-300 ${totalDistanceKm >= targetKm ? 'bg-emerald-400' : 'bg-accent'}`}
              style={{ width: `${targetPct}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between font-mono text-[10px] text-dim">
            <span>{numberFormat.format(totalDistanceKm)} / {odoFormat.format(targetKm)} km</span>
            <span>{remainingKm > 0 ? `${numberFormat.format(remainingKm)} km left` : 'Exceeded'}</span>
          </div>
        </div>
      </div>

      {/* Bar Chart */}
      <div className="rounded-xl border border-line bg-panel-2/30 p-3.5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[10.5px] font-mono text-dim">
          <div className="flex items-center gap-2.5">
            <span>Daily Distance (km)</span>
            {hasEstimatedDays && (
              <span className="inline-flex items-center gap-1 text-amber-400">
                <span className="h-2 w-2 rounded-xs border border-dashed border-amber-300 bg-amber-400/70" />
                Estimated (IoT offline)
              </span>
            )}
          </div>
          <span>Target Pace: {dailyPaceTarget} km/day</span>
        </div>

        <div className="relative pt-6">
          {hoveredIdx !== null && days[hoveredIdx] && (
            <div className="pointer-events-none absolute top-0 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap rounded-md border border-line bg-panel px-2.5 py-1 text-center shadow-lg">
              <div className="font-mono text-[11px] font-bold text-hi">
                {days[hoveredIdx].isEstimated ? 'Estimated · ' : ''}
                {formatDayDate(days[hoveredIdx].date)} · {numberFormat.format(days[hoveredIdx].distanceKm)} km
              </div>
              <div className="font-mono text-[9.5px] text-dim">
                {days[hoveredIdx].isEstimated
                  ? `IoT offline ${days[hoveredIdx].offlineGapDays} days · ${numberFormat.format(days[hoveredIdx].offlineGapTotalKm)} km total distributed`
                  : days[hoveredIdx].startOdometerKm !== null && days[hoveredIdx].endOdometerKm !== null
                    ? `Odo: ${odoFormat.format(days[hoveredIdx].startOdometerKm)} → ${odoFormat.format(days[hoveredIdx].endOdometerKm)} km`
                    : 'No 12 AM odometer snapshot'}
              </div>
            </div>
          )}

          <div className="relative h-40 border-b border-line-soft">
            {/* 100 km/day target pace line */}
            <div
              className="pointer-events-none absolute inset-x-0 z-10 border-t border-dashed border-amber-400/50"
              style={{ bottom: `${paceLineBottomPct}%` }}
            />

            <div
              className="relative z-10 grid h-full items-end gap-[2px] pb-0.5"
              style={{ gridTemplateColumns: `repeat(${days.length || 30}, minmax(0, 1fr))` }}
            >
              {days.map((day, idx) => {
                const dist = Number(day.distanceKm) || 0
                const heightPct = dist > 0 ? Math.max(6, Math.round((dist / maxVal) * 100)) : 2
                const isHovered = hoveredIdx === idx
                const hitPace = dist >= dailyPaceTarget
                return (
                  <div
                    key={day.date}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    className="flex h-full cursor-pointer items-end justify-center"
                  >
                    <div
                      style={{ height: `${heightPct}%` }}
                      className={`w-full rounded-t-sm transition-all ${
                        isHovered
                          ? 'bg-accent shadow-sm shadow-accent/30'
                          : dist === 0
                            ? 'bg-line/50'
                            : day.isEstimated
                              ? 'border border-dashed border-amber-300/80 bg-amber-400/70'
                              : hitPace
                                ? 'bg-emerald-400/85'
                                : 'bg-accent/70'
                      }`}
                    />
                  </div>
                )
              })}
            </div>
          </div>

          <div
            className="mt-1.5 grid gap-[2px] text-center font-mono text-[9px] text-dim"
            style={{ gridTemplateColumns: `repeat(${days.length || 30}, minmax(0, 1fr))` }}
          >
            {days.map((day, idx) => (
              <span key={day.date} className={hoveredIdx === idx ? 'font-bold text-accent' : ''}>
                {idx === 0 || idx === days.length - 1 || (idx + 1) % 5 === 0 ? day.dayOfMonth : ''}
              </span>
            ))}
          </div>

          {(loading || error) && (
            <div className="absolute inset-0 z-30 flex items-center justify-center rounded-lg bg-panel/80 text-xs text-dim">
              {loading ? 'Loading daily distance…' : error}
            </div>
          )}
        </div>
      </div>

      {/* Footer stats */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-2.5 font-mono text-[11px] text-dim">
        <span className="inline-flex items-center gap-1">
          <TrendingUp className="h-3.5 w-3.5 text-accent" />
          Daily Avg: <strong className="text-hi">{numberFormat.format(averageDailyKm)} km/day</strong>
        </span>
        <span className="inline-flex items-center gap-1">
          <Gauge className="h-3.5 w-3.5 text-accent" />
          Current Odometer:{' '}
          <strong className="text-hi">
            {data?.currentOdometerKm != null ? `${odoFormat.format(data.currentOdometerKm)} km` : '—'}
          </strong>
        </span>
      </div>
    </div>
  )
}
