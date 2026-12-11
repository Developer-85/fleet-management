import { useState } from 'react'
import { useFleet } from '../../../context/FleetContext'
import {
  Cpu,
  Radio,
  Clipboard,
  ClipboardCheck,
  Zap,
  Navigation,
  Server,
} from '../../icons'

export default function HardwareTab({ selectedVehicle }) {
  const { showToast } = useFleet()
  const [copiedKey, setCopiedKey] = useState(null)

  if (!selectedVehicle) return null

  const isOnline = selectedVehicle.status === 'online'
  const isIdle = selectedVehicle.status === 'idle'
  const hasSignal = selectedVehicle.signal !== null && selectedVehicle.signal !== undefined
  const signalBars = hasSignal ? Number(selectedVehicle.signal) || 0 : 0
  const hasCoords = selectedVehicle.lat !== null && selectedVehicle.lat !== undefined && selectedVehicle.lon !== null && selectedVehicle.lon !== undefined

  const handleCopy = (text, key) => {
    if (!text) return
    navigator.clipboard?.writeText(text)
    setCopiedKey(key)
    showToast?.(`Copied ${key} to clipboard`)
    setTimeout(() => {
      setCopiedKey(null)
    }, 2000)
  }

  return (
    <div
      data-component="HardwareTab"
      data-slot="tab-content"
      className="p-5 space-y-4"
    >
      {/* ── CARD 1: TCU & Hardware Controller Unit ── */}
      <div className="rounded-xl border border-line-soft bg-panel-2/50 overflow-hidden shadow-xs">
        <div className="flex items-center justify-between border-b border-line-soft bg-panel px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-accent/15 text-accent">
              <Cpu className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <span className="font-display text-[12.5px] font-bold text-hi">Telematics Control Unit (TCU)</span>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[9.5px] font-bold ${
                isOnline
                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20'
                  : isIdle
                  ? 'bg-amber-500/15 text-amber-400 border border-amber-500/20'
                  : 'bg-rose-500/15 text-rose-400 border border-rose-500/20'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isOnline ? 'bg-emerald-400 animate-pulse' : isIdle ? 'bg-amber-400' : 'bg-rose-400'
                }`}
              />
              <span className="uppercase">{selectedVehicle.status || '—'}</span>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-px bg-line-soft p-px">
          <div className="bg-panel px-3.5 py-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">Device IMEI / ID</span>
              {selectedVehicle.deviceId && (
                <button
                  type="button"
                  data-action="copy-imei"
                  onClick={() => handleCopy(selectedVehicle.deviceId, 'IMEI')}
                  className="text-lo hover:text-accent transition-colors cursor-pointer"
                  title="Copy IMEI"
                >
                  {copiedKey === 'IMEI' ? (
                    <ClipboardCheck className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Clipboard className="h-3 w-3" />
                  )}
                </button>
              )}
            </div>
            <div className="mt-0.5 font-mono text-[12px] font-bold text-hi truncate">
              {selectedVehicle.deviceId || '—'}
            </div>
          </div>

          <div className="bg-panel px-3.5 py-2.5">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">Vehicle ID</div>
            <div className="mt-0.5 font-mono text-[12px] font-bold text-hi truncate">
              {selectedVehicle.id || '—'}
            </div>
          </div>

          <div className="bg-panel px-3.5 py-2.5">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">Data Source Platform</div>
            <div className="mt-0.5 font-mono text-[12px] font-medium text-hi truncate">
              {selectedVehicle.dataSourcePlatform || '—'}
            </div>
          </div>

          <div className="bg-panel px-3.5 py-2.5">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">Chassis / VIN Bound</div>
            <div className="mt-0.5 font-mono text-[12px] font-medium text-hi truncate">
              {selectedVehicle.chassisNumber || '—'}
            </div>
          </div>
        </div>
      </div>

      {/* ── CARD 2: Cellular Connectivity & SIM Telemetry ── */}
      <div className="rounded-xl border border-line-soft bg-panel-2/50 overflow-hidden shadow-xs">
        <div className="flex items-center justify-between border-b border-line-soft bg-panel px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-accent/15 text-accent">
              <Radio className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <span className="font-display text-[12.5px] font-bold text-hi">Cellular M2M & SIM Profile</span>
          </div>
          {hasSignal ? (
            <div className="flex items-end gap-0.5 h-3.5">
              {[1, 2, 3, 4, 5].map((bar) => (
                <span
                  key={bar}
                  className={`w-1 rounded-2xs transition-colors ${
                    bar <= signalBars ? 'bg-accent' : 'bg-line-soft'
                  }`}
                  style={{ height: `${bar * 20}%` }}
                />
              ))}
            </div>
          ) : (
            <span className="font-mono text-[10px] text-dim">—</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-px bg-line-soft p-px">
          <div className="bg-panel px-3.5 py-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">SIM Phone / MSISDN</span>
              {selectedVehicle.simNumber && (
                <button
                  type="button"
                  data-action="copy-sim"
                  onClick={() => handleCopy(selectedVehicle.simNumber, 'SIM')}
                  className="text-lo hover:text-accent transition-colors cursor-pointer"
                  title="Copy SIM Number"
                >
                  {copiedKey === 'SIM' ? (
                    <ClipboardCheck className="h-3 w-3 text-emerald-400" />
                  ) : (
                    <Clipboard className="h-3 w-3" />
                  )}
                </button>
              )}
            </div>
            <div className="mt-0.5 font-mono text-[12px] font-bold text-hi truncate">
              {selectedVehicle.simNumber || '—'}
            </div>
          </div>

          <div className="bg-panel px-3.5 py-2.5">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">Signal Strength</div>
            <div className="mt-0.5 font-mono text-[12px] font-medium text-hi truncate">
              {hasSignal ? `${signalBars} / 5` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* ── CARD 3: GNSS / GPS Satellite Navigation ── */}
      <div className="rounded-xl border border-line-soft bg-panel-2/50 overflow-hidden shadow-xs">
        <div className="flex items-center justify-between border-b border-line-soft bg-panel px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-accent/15 text-accent">
              <Navigation className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <span className="font-display text-[12.5px] font-bold text-hi">GNSS Satellite Positioning</span>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-px bg-line-soft p-px">
          <div className="bg-panel px-3.5 py-2.5">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">Current Fix Coordinates</div>
            <div className="mt-0.5 font-mono text-[12px] font-medium text-hi truncate">
              {hasCoords
                ? `${Number(selectedVehicle.lat).toFixed(4)}°, ${Number(selectedVehicle.lon).toFixed(4)}°`
                : '—'}
            </div>
          </div>

          <div className="bg-panel px-3.5 py-2.5">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">Heading</div>
            <div className="mt-0.5 font-mono text-[12px] font-medium text-hi truncate">
              {selectedVehicle.headingDeg != null ? `${selectedVehicle.headingDeg}°` : '—'}
            </div>
          </div>
        </div>
      </div>

      {/* ── CARD 4: Firmware Version ── */}
      <div className="rounded-xl border border-line-soft bg-panel-2/50 overflow-hidden shadow-xs">
        <div className="flex items-center justify-between border-b border-line-soft bg-panel px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-accent/15 text-accent">
              <Server className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <span className="font-display text-[12.5px] font-bold text-hi">Firmware Version</span>
          </div>
        </div>

        <div className="bg-panel px-4 py-3">
          <div className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">Installed Version</div>
          <div className="mt-0.5 font-mono text-[13px] font-bold text-hi">
            {selectedVehicle.firmware ? `v${selectedVehicle.firmware}` : '—'}
          </div>
        </div>
      </div>

      {/* ── CARD 5: Electrical & Sensor Telemetry ── */}
      <div className="rounded-xl border border-line-soft bg-panel-2/50 overflow-hidden shadow-xs">
        <div className="flex items-center justify-between border-b border-line-soft bg-panel px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-accent/15 text-accent">
              <Zap className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <span className="font-display text-[12.5px] font-bold text-hi">Hardware Electrical Bus & Power</span>
          </div>
          <span className="font-mono text-[10px] text-dim">
            Synced: {selectedVehicle.lastSeen || '—'}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-px bg-line-soft p-px">
          <div className="bg-panel px-3.5 py-2.5">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">Main Supply Voltage</div>
            <div className="mt-0.5 font-mono text-[12px] font-bold text-hi truncate">
              {selectedVehicle.voltageV != null ? `${selectedVehicle.voltageV} V DC` : '—'}
            </div>
          </div>

          <div className="bg-panel px-3.5 py-2.5">
            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-dim">ACC Ignition Line</div>
            <div className="mt-0.5 font-mono text-[12px] font-medium text-hi truncate">
              {selectedVehicle.ignition === true
                ? 'On'
                : selectedVehicle.ignition === false
                ? 'Off'
                : '—'}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
