import { Link } from 'react-router-dom'
import { Leaf, ChevronRight, Activity, TrendingUp, Zap, Trees } from './icons'

const numberFormat = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 })
const formatMetric = (value) => value == null ? '—' : numberFormat.format(value)

export default function FleetOperationsEsgCard({ summary, loadError = false }) {
  const esg = summary?.dailyOperationsEsg
  const metrics = esg?.metrics || {}
  const factors = esg?.methodology?.factors || {}
  const dieselBaselineCost = metrics.dieselSavedLiters != null && factors.dieselCostPerLiter != null
    ? metrics.dieselSavedLiters * factors.dieselCostPerLiter : null
  const costReductionPct = dieselBaselineCost > 0 && metrics.costSavingsInr != null
    ? Math.round((metrics.costSavingsInr / dieselBaselineCost) * 100) : null
  const stats = {
    totalTodayKm: formatMetric(metrics.distanceKm),
    energyKwh: formatMetric(metrics.energyKwh),
    co2SavedKg: formatMetric(metrics.co2AvoidedKg),
    dieselSavedLiters: formatMetric(metrics.dieselSavedLiters),
    treesEquivalent: formatMetric(metrics.treesEquivalent),
    costSavingsInr: formatMetric(metrics.costSavingsInr),
    onlineCount: esg?.fleet?.online ?? '—',
    energyEfficiency: metrics.distanceKm != null && metrics.energyKwh > 0
      ? `${numberFormat.format(metrics.distanceKm / metrics.energyKwh)} km/kWh`
      : '—',
    costReductionPct: costReductionPct == null ? '—' : `~${costReductionPct}% Less`,
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-line bg-panel shadow-xs">
      {/* Minimalist Compact Header */}
      <div className="flex items-center justify-between border-b border-line-soft bg-panel/50 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <Leaf className="h-4 w-4 text-emerald-400" strokeWidth={2.2} />
          <span className="font-display text-xs font-bold text-hi sm:text-sm">
            Daily Operations & ESG Impact
          </span>
          <span className="hidden sm:inline text-[11px] text-dim">
            · Eco-Efficiency & Fuel Cost Offsets
          </span>
        </div>

        <Link
          to="/esg"
          className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-lo hover:text-accent transition-colors cursor-pointer"
        >
          <span>View ESG Report</span>
          <ChevronRight className="h-3 w-3" strokeWidth={2.4} />
        </Link>
      </div>

      {/* 4 Minimalist KPI Tiles */}
      <div className="p-3.5 sm:p-4 space-y-2.5">
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {/* Metric 1: Distance */}
          <div className="rounded-lg border border-line bg-panel-2/40 p-2.5 transition-colors hover:border-line">
            <div className="flex items-center justify-between text-[11px] text-dim font-medium">
              <span className="flex items-center gap-1 text-accent">
                <Activity className="h-3 w-3" />
                Distance Today
              </span>
              <span className="font-mono text-[10.5px]">{stats.onlineCount} Online</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-display text-xl font-bold text-hi tabular-nums">
                {stats.totalTodayKm}
              </span>
              <span className="text-[11px] text-dim font-mono">km</span>
            </div>
          </div>

          {/* Metric 2: Energy */}
          <div className="rounded-lg border border-line bg-panel-2/40 p-2.5 transition-colors hover:border-line">
            <div className="flex items-center justify-between text-[11px] text-dim font-medium">
              <span className="flex items-center gap-1 text-sky-400">
                <Zap className="h-3 w-3" />
                Energy Used
              </span>
              <span className="font-mono text-[10.5px]">{stats.energyEfficiency}</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-display text-xl font-bold text-hi tabular-nums">
                {stats.energyKwh}
              </span>
              <span className="text-[11px] text-dim font-mono">kWh</span>
            </div>
          </div>

          {/* Metric 3: CO2 Offset */}
          <div className="rounded-lg border border-line bg-panel-2/40 p-2.5 transition-colors hover:border-line">
            <div className="flex items-center justify-between text-[11px] text-dim font-medium">
              <span className="flex items-center gap-1 text-emerald-400">
                <Leaf className="h-3 w-3" />
                CO₂ Offset
              </span>
              <span className="font-mono text-[10.5px] text-emerald-400">{stats.dieselSavedLiters}L saved</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-display text-xl font-bold text-emerald-400 tabular-nums">
                {stats.co2SavedKg}
              </span>
              <span className="text-[11px] text-dim font-mono">kg CO₂</span>
            </div>
          </div>

          {/* Metric 4: Cost Savings */}
          <div className="rounded-lg border border-line bg-panel-2/40 p-2.5 transition-colors hover:border-line">
            <div className="flex items-center justify-between text-[11px] text-dim font-medium">
              <span className="flex items-center gap-1 text-emerald-400">
                <TrendingUp className="h-3 w-3" />
                Fuel Cost Saved
              </span>
              <span className="font-mono text-[10.5px] text-emerald-400">{stats.costReductionPct}</span>
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className="font-display text-xl font-bold text-emerald-400 tabular-nums">
                ₹{stats.costSavingsInr}
              </span>
              <span className="text-[11px] text-dim font-mono">vs Diesel</span>
            </div>
          </div>
        </div>

        {/* Minimalist 1-Line ESG Ribbon */}
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-1.5 text-[11px]">
          <div className="flex items-center gap-1.5 text-emerald-300">
            <Trees className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <span>
              {stats.co2SavedKg === '—'
                ? 'Today’s ESG impact is unavailable because trip distance or energy data is missing.'
                : <>EV operations avoided <strong className="text-emerald-100 font-semibold">{stats.co2SavedKg} kg CO₂</strong> today versus the diesel baseline</>}
            </span>
          </div>
          <span className="font-mono font-medium text-emerald-400 shrink-0">
            🌱 {stats.treesEquivalent} Trees Eq.
          </span>
        </div>
        {loadError && <div role="status" className="text-[11px] text-amber-300">Dashboard impact data could not be loaded.</div>}
      </div>
    </div>
  )
}
