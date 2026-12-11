export const DEPOT_OPTIONS = [
  'All Depots (Global)',
  'Pune Central Depot',
  'Okhla Service Yard',
  'Bengaluru Ring Hub',
  'Prenzlauer Berg Depot',
  'Mitte Central Logistics',
]

export const PERMISSION_MATRIX = [
  { module: 'Fleet Dashboard & Live KPIs', superadmin: 'Full Access', admin: 'Full Access', operator: 'Full Access' },
  { module: 'Vehicle Registry & Specs', superadmin: 'View, Add, Edit, Delete', admin: 'View, Add, Edit (No Delete)', operator: 'View Only' },
  { module: 'Add Vehicle (Single / Bulk Excel)', superadmin: 'Full Access', admin: 'Full Access', operator: 'Restricted' },
  { module: 'Edit Vehicle Specs & Assignments', superadmin: 'Full Access', admin: 'Full Access', operator: 'Restricted' },
  { module: 'Delete Vehicle (Danger Zone)', superadmin: 'Full Access', admin: 'Restricted', operator: 'Restricted' },
  { module: 'Export Vehicle Reports (.CSV)', superadmin: 'Full Access', admin: 'Full Access', operator: 'Full Access' },
  { module: 'Live Telemetry & Trip Timelines', superadmin: 'Full Access', admin: 'Full Access', operator: 'Full Access' },
  { module: 'IoT Devices Registry (/devices)', superadmin: 'View & Inspect', admin: 'View & Inspect', operator: 'View & Inspect' },
  { module: 'Geofence Management (/geofences)', superadmin: 'Add, Edit, Delete (Global)', admin: 'Add, Edit (Depot Level)', operator: 'View Active Fences' },
  { module: 'Alerts & Event Feed (/alerts)', superadmin: 'View, Filter, Dismiss', admin: 'View, Filter, Dismiss', operator: 'View & Filter Only' },
  { module: 'ESG & Carbon Savings (/esg)', superadmin: 'Full View & Analytics', admin: 'Full View & Analytics', operator: 'Full View & Analytics' },
  { module: 'Admin & Role Management (/admins)', superadmin: 'Full Access (Invite, Edit, Delete)', admin: 'Depot-Scoped (Add, Edit, Delete, Reset Operator)', operator: 'No Access' },
  { module: 'Global Settings & System Policies', superadmin: 'Full Edit Access', admin: 'Read Only', operator: 'No Access' },
]

export const ROLES = [
  {
    value: 'superadmin',
    label: 'Super Admin',
    color: 'text-accent',
    bg: 'bg-accent/15',
    border: 'border-accent/30',
    scope: 'All Depots (Global)',
    description: 'Complete unrestricted organization-level authority across vehicles, user access, and system policies.',
    permissionsList: [
      'Full vehicle registry control: View, Add, Edit, and Delete',
      'Single & Bulk Excel/CSV vehicle onboarding & full data import',
      'Full Team & Admin management (Invite, Edit roles, Delete members)',
      'Global geofence creation, editing, and perimeter deletion',
      'Full Organization Settings & notification policy configuration',
      'Acknowledge & dismiss all system alert feeds',
    ],
    permissions: {
      vehicles: { view: true, edit: true, delete: true, add: true },
      alerts: { view: true, dismiss: true },
      admins: { view: true, add: true, edit: true, delete: true },
      settings: { view: true, edit: true },
      geofences: { view: true, add: true, edit: true, delete: true },
      reports: { export: true },
    },
  },
  {
    value: 'admin',
    label: 'Admin (Fleet Manager)',
    color: 'text-green',
    bg: 'bg-green/15',
    border: 'border-green/30',
    scope: 'Assigned Depot / Hub',
    description: 'Operational management of vehicles, drivers, depot geofences, and alert resolution.',
    permissionsList: [
      'View, add, and edit vehicle specifications (Deletion restricted)',
      'Single & Bulk Excel/CSV vehicle onboarding for assigned depot',
      'Export vehicle telemetry, compliance & driver .CSV reports',
      'Manage depot-level geofence boundaries and parking corridors',
      'Acknowledge and dismiss overspeed, low battery & breach alerts',
      'Manage depot-scoped admins & operators (Add, Edit, Delete, Reset Operator Password)',
    ],
    permissions: {
      vehicles: { view: true, edit: true, delete: false, add: true },
      alerts: { view: true, dismiss: true },
      admins: { view: true, add: true, edit: true, delete: true },
      settings: { view: true, edit: false },
      geofences: { view: true, add: true, edit: true, delete: false },
      reports: { export: true },
    },
  },
  {
    value: 'operator',
    label: 'Operator (Live Monitor)',
    color: 'text-amber',
    bg: 'bg-amber/15',
    border: 'border-amber/30',
    scope: 'Live Shift / Active Feed',
    description: 'Real-time telemetry monitoring, dispatch tracking, trip route inspection, and alert surveillance.',
    permissionsList: [
      'Real-time map tracking, battery SoC %, and powertrain diagnostics',
      'Trip itineraries, stoppage history, and breadcrumb auditing',
      'One-click driver contact shortcuts (Phone call, WhatsApp)',
      'Export vehicle status & telemetry summary reports (.CSV)',
      'Active event feed & notification surveillance (View-only)',
      'Strictly restricted from editing vehicles, admins, or settings',
    ],
    permissions: {
      vehicles: { view: true, edit: false, delete: false, add: false },
      alerts: { view: true, dismiss: false },
      admins: { view: false, add: false, edit: false, delete: false },
      settings: { view: false, edit: false },
      geofences: { view: true, add: false, edit: false, delete: false },
      reports: { export: true },
    },
  },
]

export const ALL_DEPOTS_LABEL = 'All Depots (Global)'

export const toApiRole = (role) => (role === 'superadmin' ? 'super_admin' : role)
export const toUiRole = (role) => (role === 'super_admin' ? 'superadmin' : role)

export const depotIdsToLabel = (depotIds) => {
  if (!Array.isArray(depotIds) || depotIds.length === 0) return 'No depot assigned'
  if (depotIds.includes('*')) return ALL_DEPOTS_LABEL
  return depotIds.join(', ')
}

export const depotLabelToIds = (depotLabel) => {
  if (!depotLabel || depotLabel === 'No depot assigned') return []
  if (depotLabel === ALL_DEPOTS_LABEL) return ['*']
  return depotLabel
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean)
}

export const getNameInitials = (name) => {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0][0].toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export const normalizeAdminUser = (user) => {
  const depotIds = Array.isArray(user.depotIds) ? user.depotIds : []
  return {
    ...user,
    id: String(user.id ?? user._id ?? ''),
    initials: getNameInitials(user.name),
    role: toUiRole(user.role),
    depotIds,
    depot: depotIdsToLabel(depotIds),
    active: user.active !== false,
    joinedAt: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '—',
  }
}

export const validateAdminName = (name) => {
  const trimmed = String(name || '').trim()
  return trimmed.length >= 6 && trimmed.length <= 20
}

export const validateAdminPassword = (password) =>
  typeof password === 'string' &&
  password.length >= 6 &&
  /[A-Z]/.test(password) &&
  /[a-z]/.test(password) &&
  /\d/.test(password) &&
  /[^A-Za-z0-9]/.test(password)

export const validateAdminPhone = (phone) => {
  const trimmed = String(phone || '').trim()
  if (!trimmed) return true
  return /^\+?[0-9().\-\s]{7,25}$/.test(trimmed) && (trimmed.match(/\d/g) || []).length >= 7
}
