import { Users, Phone, MessageSquare, Mail } from '../../icons'

export default function DriverContactsTab({ selectedVehicle }) {
  const driverName = selectedVehicle.driver || '—'
  const driverPhone = selectedVehicle.driverPhone || ''
  const supervisorName = selectedVehicle.hubSupervisorName || '—'
  const supervisorPhone = selectedVehicle.hubSupervisorPhone || ''
  const supervisorEmail = selectedVehicle.hubSupervisorEmail || ''
  const initials = selectedVehicle.driver
    ? selectedVehicle.driver
        .split(' ')
        .filter(Boolean)
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : '—'

  return (
    <div data-component="DriverContactsTab" data-slot="driver-contacts" className="p-5 space-y-4">
      {/* Driver Contact Card */}
      <div className="rounded-xl border border-line-soft bg-panel-2/50 overflow-hidden shadow-xs">
        <div className="flex items-center justify-between border-b border-line-soft bg-panel px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-accent/15 text-accent">
              <Users className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <span className="font-display text-[12.5px] font-bold text-hi">Assigned Pilot / Driver</span>
          </div>
        </div>

        <div className="p-4 bg-panel space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-accent/15 text-accent font-bold font-display text-[15px] border border-accent/30">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-display text-[14px] font-bold text-hi truncate">
                {driverName}
              </div>
              <div className="font-mono text-[11.5px] text-lo">
                {driverPhone || '—'}
              </div>
            </div>
          </div>

          {driverPhone && (
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-line-soft/60">
              <a
                href={`tel:${driverPhone}`}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-accent/15 py-2 text-[12px] font-semibold text-accent hover:bg-accent/25 transition-all text-center"
              >
                <Phone className="h-3.5 w-3.5" />
                Call Driver
              </a>
              <a
                href={`https://wa.me/${driverPhone.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="flex items-center justify-center gap-1.5 rounded-lg border border-line bg-panel-2 py-2 text-[12px] font-semibold text-hi hover:bg-hover transition-all text-center"
              >
                <MessageSquare className="h-3.5 w-3.5 text-green" />
                WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Hub Supervisor Contact Card */}
      <div className="rounded-xl border border-line-soft bg-panel-2/50 overflow-hidden shadow-xs">
        <div className="flex items-center justify-between border-b border-line-soft bg-panel px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded bg-amber/15 text-amber">
              <Users className="h-3 w-3" strokeWidth={2.5} />
            </span>
            <span className="font-display text-[12.5px] font-bold text-hi">Depot Hub Supervisor</span>
          </div>
          <span className="rounded bg-panel-2 px-2 py-0.5 font-mono text-[10px] text-lo border border-line-soft">
            {selectedVehicle.location || '—'}
          </span>
        </div>

        <div className="p-4 bg-panel space-y-3">
          <div className="space-y-1.5 text-[12px]">
            <div className="flex justify-between items-center py-1 border-b border-line-soft/60">
              <span className="text-dim">Supervisor Name:</span>
              <span className="font-mono font-bold text-hi">
                {supervisorName}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-line-soft/60">
              <span className="text-dim">Supervisor Phone:</span>
              <span className="font-mono font-medium text-hi">
                {supervisorPhone || '—'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-line-soft/60">
              <span className="text-dim">Hub Desk Email:</span>
              <span className="font-mono font-medium text-lo truncate max-w-[200px]">
                {supervisorEmail || '—'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1 border-b border-line-soft/60">
              <span className="text-dim">City:</span>
              <span className="font-mono font-medium text-hi">
                {selectedVehicle.city || selectedVehicle.location || '—'}
              </span>
            </div>
            <div className="flex justify-between items-center py-1">
              <span className="text-dim">Hub ID:</span>
              <span className="font-mono font-medium text-accent">{selectedVehicle.hubId || '—'}</span>
            </div>
          </div>

          {(supervisorPhone || supervisorEmail) && (
            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-line-soft/60">
              {supervisorPhone && (
                <a
                  href={`tel:${supervisorPhone}`}
                  className="flex items-center justify-center gap-1.5 rounded-lg bg-amber/15 py-2 text-[12px] font-semibold text-amber hover:bg-amber/25 transition-all text-center"
                >
                  <Phone className="h-3.5 w-3.5" />
                  Call Supervisor
                </a>
              )}
              {supervisorEmail && (
                <a
                  href={`mailto:${supervisorEmail}`}
                  className="flex items-center justify-center gap-1.5 rounded-lg border border-line bg-panel-2 py-2 text-[12px] font-semibold text-hi hover:bg-hover transition-all text-center"
                >
                  <Mail className="h-3.5 w-3.5 text-accent" />
                  Send Email
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
