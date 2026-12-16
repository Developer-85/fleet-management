import { useState, useMemo } from 'react'
import { PieChart } from './icons'

export default function FleetStatusDonutCard({ statusSplit, loadError = false }) {
  const [hoveredDonutSegment, setHoveredDonutSegment] = useState(null)
  const [selectedStatusKey, setSelectedStatusKey] = useState('auto')

  const donutData = useMemo(() => {
    const split = statusSplit || {}
    const moving = split.moving || 0
    const charging = split.charging || 0
    const idle = split.idle || 0
    const offline = split.offline || 0
    const vehiclesByStatus = split.vehiclesByStatus || {}

    const segments = [
      { key: 'moving', label: 'In Transit / Moving', count: moving, color: '#10B981', hoverColor: '#34D399', bgClass: 'bg-emerald-500', vehicles: vehiclesByStatus.moving || [] },
      { key: 'charging', label: 'Fast Charging', count: charging, color: '#0EA5E9', hoverColor: '#38BDF8', bgClass: 'bg-sky-500', vehicles: vehiclesByStatus.charging || [] },
      { key: 'idle', label: 'Idle at Depot', count: idle, color: '#F59E0B', hoverColor: '#FBBF24', bgClass: 'bg-amber-500', vehicles: vehiclesByStatus.idle || [] },
      { key: 'offline', label: 'Offline / Standby', count: offline, color: '#64748B', hoverColor: '#94A3B8', bgClass: 'bg-slate-500', vehicles: vehiclesByStatus.offline || [] },
    ]

    const totalCount = split.total ?? segments.reduce((acc, s) => acc + s.count, 0)

    // Compute SVG stroke-dasharray values for donut ring
    let accumulatedAngle = 0
    const circumference = 2 * Math.PI * 40 // radius = 40, circ ≈ 251.32

    const slices = segments.map((seg) => {
      const pct = totalCount ? (seg.count / totalCount) * 100 : 0
      const strokeLength = (pct / 100) * circumference
      const strokeOffset = -((accumulatedAngle / 100) * circumference)
      accumulatedAngle += pct

      return {
        ...seg,
        pct: Math.round(pct),
        strokeDasharray: `${strokeLength} ${circumference}`,
        strokeDashoffset: strokeOffset,
      }
    })

    return { slices, totalCount, moving, charging, idle, offline }
  }, [statusSplit])

  const activeDonutSlice =
    hoveredDonutSegment !== null ? donutData.slices[hoveredDonutSegment] : null

  const effectiveSelectedKey =
    selectedStatusKey === 'auto'
      ? (donutData.charging > 0 ? 'charging' : null)
      : selectedStatusKey

  const selectedSlice = effectiveSelectedKey
    ? donutData.slices.find((s) => s.key === effectiveSelectedKey) || null
    : null

  const toggleStatusSelection = (key) => {
    setSelectedStatusKey((prev) => {
      const current = prev === 'auto' ? (donutData.charging > 0 ? 'charging' : null) : prev
      return current === key ? null : key
    })
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel shadow-xs">
      {/* ── 1. Header Bar ────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft bg-panel/60 px-4 py-3 sm:px-5">
        <div className="flex items-center gap-2">
          <div className="flex h-6 w-6 items-center justify-center rounded-lg border border-accent/30 bg-accent/15 text-accent shadow-2xs">
            <PieChart className="h-3.5 w-3.5" strokeWidth={2.2} />
          </div>
          <span className="font-display text-sm font-bold text-hi">
            Live Vehicle Status Split
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10.5px] font-semibold text-emerald-400">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>{statusSplit ? donutData.moving : '—'} In Motion</span>
          </span>
          <span className="rounded-full border border-line-soft bg-panel-2 px-2 py-0.5 font-mono text-[10.5px] text-dim">
            {statusSplit ? donutData.totalCount : '—'} Total
          </span>
        </div>
      </div>

      {/* ── 2. Donut & Interactive Legend Content ────────────────────────────── */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div className="flex flex-col sm:flex-row items-center justify-center gap-6 my-auto py-2">
          {/* Donut SVG Ring */}
          <div className="relative h-36 w-36 shrink-0">
            <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90 transform">
              {/* Background Ring */}
              <circle
                cx="50"
                cy="50"
                r="40"
                fill="transparent"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="13"
              />

              {/* Donut Segments */}
              {donutData.slices.map((seg, idx) => {
                if (!seg.count) return null
                const isHovered = hoveredDonutSegment === idx || effectiveSelectedKey === seg.key
                return (
                  <circle
                    key={seg.key}
                    cx="50"
                    cy="50"
                    r="40"
                    fill="transparent"
                    stroke={isHovered ? seg.hoverColor : seg.color}
                    strokeWidth={isHovered ? '15' : '13'}
                    strokeDasharray={seg.strokeDasharray}
                    strokeDashoffset={seg.strokeDashoffset}
                    strokeLinecap="round"
                    onMouseEnter={() => setHoveredDonutSegment(idx)}
                    onMouseLeave={() => setHoveredDonutSegment(null)}
                    onClick={() => toggleStatusSelection(seg.key)}
                    className="cursor-pointer transition-all duration-200"
                  />
                )
              })}
            </svg>

            {/* Center Metrics Readout */}
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              {activeDonutSlice ? (
                <>
                  <span className="font-mono text-[18px] font-bold text-hi leading-none">
                    {activeDonutSlice.count}
                  </span>
                  <span className="text-[10px] font-medium text-dim mt-0.5">
                    {activeDonutSlice.pct}%
                  </span>
                </>
              ) : (
                <>
                  <span className="font-mono text-[19px] font-bold text-hi leading-none">
                    {statusSplit ? donutData.totalCount : '—'}
                  </span>
                  <span className="text-[10px] font-mono text-dim mt-0.5 uppercase tracking-wide">
                    {statusSplit ? 'Vehicles' : 'Loading'}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Interactive Legend List */}
          <div className="flex-1 space-y-2 w-full">
            {donutData.slices.map((seg, idx) => {
              const isHovered = hoveredDonutSegment === idx
              const isSelected = effectiveSelectedKey === seg.key
              return (
                <div
                  key={seg.key}
                  onMouseEnter={() => setHoveredDonutSegment(idx)}
                  onMouseLeave={() => setHoveredDonutSegment(null)}
                  onClick={() => toggleStatusSelection(seg.key)}
                  className={`flex items-center justify-between rounded-lg px-3 py-1.75 transition-colors cursor-pointer ${
                    isSelected || isHovered ? 'bg-panel-2 border border-line-soft shadow-xs' : 'hover:bg-panel-2/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-2.5 w-2.5 rounded-full shrink-0"
                      style={{ background: seg.color }}
                    />
                    <span className="text-[12px] font-medium text-lo truncate">{seg.label}</span>
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[12px]">
                    <span className="font-bold text-hi">{seg.count}</span>
                    <span className="text-[10.5px] text-dim">({seg.pct}%)</span>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* ── 2b. Selected Status Vehicle Details ─────────────────────────────── */}
        {selectedSlice && (
          <div className="mt-3 rounded-lg border border-line-soft bg-panel-2/60 p-2.5">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-line-soft/50">
              <div className="flex items-center gap-2 min-w-0">
                <span className="h-2 w-2 rounded-full shrink-0" style={{ background: selectedSlice.color }} />
                <span className="font-mono text-[11px] font-semibold text-hi truncate">
                  {selectedSlice.label} Vehicles ({selectedSlice.count})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStatusKey(null)}
                className="font-mono text-[10px] text-dim hover:text-hi cursor-pointer"
              >
                Hide
              </button>
            </div>
            {selectedSlice.vehicles.length > 0 ? (
              <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {selectedSlice.vehicles.map((v) => (
                  <div
                    key={v.id || v.plate}
                    className="flex items-center justify-between gap-2 rounded-md border border-line-soft/40 bg-panel/70 px-2.5 py-1.5 text-[11px]"
                  >
                    <div className="min-w-0">
                      <div className="font-mono font-semibold text-hi truncate">
                        {v.plate && v.plate !== '—' ? v.plate : v.name || v.id}
                      </div>
                      <div className="text-[10px] text-dim truncate">
                        {[v.hubName, v.location].filter(Boolean).join(' · ') || v.name || '—'}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono">
                      {v.soc !== null && v.soc !== undefined && (
                        <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[10.5px] font-semibold text-sky-400">
                          {Math.round(v.soc)}%
                        </span>
                      )}
                      {v.lastSeen && (
                        <span className="text-[10px] text-dim">{v.lastSeen}</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="mt-2 text-[11px] text-dim">No vehicles currently in {selectedSlice.label.toLowerCase()}.</div>
            )}
          </div>
        )}

        {/* ── 3. Footer Summary Strip ────────────────────────────────────────── */}
        <div className="mt-4 flex items-center justify-between border-t border-line-soft/50 pt-2.5 font-mono text-[11px]">
          <span className="text-dim">
            Fleet Deployment Rate: <strong className="text-emerald-400">{donutData.totalCount ? `${Math.round((donutData.moving / donutData.totalCount) * 100)}%` : '—'}</strong>
          </span>
          <span className="text-dim">
            Charging Queue: <strong className="text-sky-400">{donutData.totalCount ? `${donutData.charging} Vehicles` : '—'}</strong>
          </span>
        </div>
        {loadError && <div role="status" className="mt-2 text-[11px] text-amber-300">Live vehicle status could not be loaded.</div>}
      </div>
    </div>
  )
}
