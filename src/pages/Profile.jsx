import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Topbar from '../components/Topbar'
import { ShieldCheck, Power, Phone, Briefcase, MapPin, Mail, Building, Globe, Hash, Check } from '../components/icons'
import { useFleet } from '../context/FleetContext'
import { ROLES, getNameInitials } from '../data/admins'
import { authApi } from '../services/auth'

const formatRole = (role) => role === 'super_admin' ? 'superadmin' : role

export default function Profile() {
  const navigate = useNavigate()
  const { currentUser, logout } = useFleet()
  const [permissions, setPermissions] = useState(null)

  useEffect(() => {
    let active = true
    authApi.permissions()
      .then(({ data }) => { if (active) setPermissions(data.permissions || []) })
      .catch(() => { if (active) setPermissions([]) })
    return () => { active = false }
  }, [])

  if (!currentUser) {
    return <div className="flex min-h-0 flex-1 items-center justify-center text-sm text-dim">Loading profile…</div>
  }

  const roleMeta = ROLES.find(({ value }) => value === formatRole(currentUser.role)) ?? ROLES[0]
  const depotScope = currentUser.depotIds?.includes('*')
    ? 'All depots'
    : currentUser.depotIds?.length
      ? currentUser.depotIds.join(', ')
      : 'No depots assigned'
  const initials = getNameInitials(currentUser.name)
  const notProvided = 'Not provided'

  return (
    <div data-component="ProfilePage" data-slot="page-layout" className="flex min-h-0 flex-1 flex-col md:overflow-hidden">
      <Topbar title="Admin Profile" subtitle="Your account details, assigned depots, and access role" />

      <div className="flex-1 overflow-y-auto px-4 pb-24 py-5 sm:px-6 md:pb-5">
        <div className="mx-auto max-w-5xl space-y-6">
          <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-xs">
            <div className="h-28 bg-gradient-to-r from-accent/25 via-emerald-500/10 to-accent/5" />
            <div className="flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="-mt-10 flex items-end gap-4">
                <div className="flex h-20 w-20 items-center justify-center rounded-xl border-4 border-panel bg-panel-2 font-display text-2xl font-bold text-accent shadow-md">{initials}</div>
                <div className="mb-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="font-display text-xl font-bold text-hi">{currentUser.name}</h1>
                    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${roleMeta.bg} ${roleMeta.color}`}>
                      <ShieldCheck className="h-3 w-3" strokeWidth={2.4} />
                      {roleMeta.label}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-lo">{currentUser.email}</p>
                </div>
              </div>
              <div className="flex gap-2 self-start sm:self-center">
                <button onClick={() => navigate('/settings')} className="rounded-lg border border-line px-3 py-1.5 text-xs font-medium text-hi hover:bg-hover">Settings</button>
                <button onClick={logout} className="inline-flex items-center gap-1.5 rounded-lg border border-red/20 bg-red/10 px-3 py-1.5 text-xs font-medium text-red hover:bg-red/20">
                  <Power className="h-3.5 w-3.5" /> Sign Out
                </button>
              </div>
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-xs">
            <div className="flex items-center gap-2 border-b border-line-soft bg-panel-2/30 px-5 py-3.5">
              <Briefcase className="h-4 w-4 text-accent" />
              <h2 className="font-display text-sm font-bold text-hi">Account Details</h2>
            </div>
            <div className="grid divide-y divide-line-soft md:grid-cols-2 md:divide-x md:divide-y-0">
              <div className="space-y-5 p-5">
                <Detail icon={Mail} label="Email address" value={currentUser.email} />
                <Detail icon={Phone} label="Phone number" value={currentUser.phone || notProvided} />
                <Detail icon={Briefcase} label="Job title" value={notProvided} />
              </div>
              <div className="space-y-5 p-5">
                <Detail icon={MapPin} label="Assigned depot scope" value={depotScope} />
                <Detail icon={Building} label="Organization" value={notProvided} />
                <Detail icon={Globe} label="Operating region" value={notProvided} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-line-soft bg-panel-2/40 px-5 py-3 text-xs sm:grid-cols-4">
              <Meta label="Account ID" value={currentUser.id} icon={Hash} />
              <Meta label="Role" value={roleMeta.label} />
              <Meta label="Status" value={currentUser.active ? 'Active' : 'Inactive'} />
              <Meta label="Access scope" value={depotScope} />
            </div>
          </section>

          <section className="overflow-hidden rounded-xl border border-line bg-panel shadow-xs">
            <div className="flex items-center gap-2 border-b border-line-soft bg-panel-2/30 px-5 py-3.5">
              <ShieldCheck className="h-4 w-4 text-accent" />
              <h2 className="font-display text-sm font-bold text-hi">Role Privileges & Permissions</h2>
            </div>
            <div className="space-y-3 p-5">
              <p className="text-xs leading-relaxed text-lo">{roleMeta.description}</p>
              {permissions === null ? (
                <p className="border-t border-line-soft pt-4 text-xs text-dim">Loading account permissions…</p>
              ) : permissions.length === 0 ? (
                <p className="border-t border-line-soft pt-4 text-xs text-dim">No permissions were returned for this account.</p>
              ) : <div className="grid gap-2.5 border-t border-line-soft pt-4 sm:grid-cols-2">
                {formatPermissions(permissions).map((permission) => (
                  <div key={permission} className="flex items-start gap-2 text-xs text-hi">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" strokeWidth={3} />
                    <span>{permission}</span>
                  </div>
                ))}
              </div>}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

function formatPermissions(grants) {
  const has = (grant) => grants.includes(grant)
  const descriptions = []

  if (has('dashboard:read')) descriptions.push('Fleet dashboard: View')
  if (has('vehicles:read')) {
    if (has('vehicles:archive') && has('vehicles:update')) {
      descriptions.push('Full vehicle registry control: View, Add, Edit, and Delete')
    } else if (has('vehicles:update')) {
      descriptions.push('Vehicle registry control: View, Add, and Edit')
    } else descriptions.push('Vehicle registry control: View')
  }
  if (has('vehicles:update')) descriptions.push('Single & Bulk Excel/CSV vehicle onboarding & full data import')
  if (has('vehicles:export')) descriptions.push('Export fleet and vehicle reports')
  if (has('telemetry:read')) descriptions.push('Live telemetry, trip history, and vehicle diagnostics: View')
  if (has('devices:read')) descriptions.push('IoT device registry: View')
  if (has('users:read')) {
    if (has('users:create') && has('users:update') && has('users:delete')) {
      descriptions.push('Full Team & Admin management (Invite, Edit roles, Delete members)')
    } else if (has('users:create')) descriptions.push('Team management: View roster and invite members')
    else descriptions.push('Team roster: View')
  }
  if (has('geofences:read')) {
    if (has('geofences:create') && has('geofences:update') && has('geofences:delete')) {
      descriptions.push('Global geofence creation, editing, and perimeter deletion')
    } else if (has('geofences:update')) descriptions.push('Geofence access: View and edit assigned zones')
    else descriptions.push('Geofences: View')
  }
  if (has('settings:read')) {
    descriptions.push(has('settings:update')
      ? 'Full Organization Settings & notification policy configuration'
      : 'Organization settings: View')
  }
  if (has('alerts:read')) {
    descriptions.push(has('alerts:dismiss')
      ? 'Acknowledge & dismiss all system alert feeds'
      : 'System alert feeds: View')
  }
  if (has('esg:read')) descriptions.push('ESG and fleet impact analytics: View')
  return descriptions
}

function Detail({ icon: Icon, label, value }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-panel-2 text-accent"><Icon className="h-4 w-4" /></div>
      <div className="min-w-0">
        <div className="text-[11px] text-dim">{label}</div>
        <div className="break-words text-[13px] font-semibold text-hi">{value}</div>
      </div>
    </div>
  )
}

function Meta({ icon: Icon, label, value }) {
  return (
    <div className="min-w-0">
      <span className="text-dim">{Icon && <Icon className="mr-1 inline h-3 w-3" />}{label}: </span>
      <strong className="break-words text-hi">{value}</strong>
    </div>
  )
}
