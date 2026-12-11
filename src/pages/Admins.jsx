import { useState, useEffect } from 'react'
import Topbar from '../components/Topbar'
import { useFleet } from '../context/FleetContext'
import { authApi } from '../services/auth'
import { useScrollLock } from '../hooks/useScrollLock'
import {
  ROLES,
  PERMISSION_MATRIX,
  ALL_DEPOTS_LABEL,
  normalizeAdminUser,
  toApiRole,
  toUiRole,
  depotLabelToIds,
  validateAdminName,
  validateAdminPassword,
  validateAdminPhone,
} from '../data/admins'
import { Plus, Edit2, Trash2, ShieldCheck, X, Save, Users, Check, Info, MapPin, Eye, EyeOff, KeyRound } from '../components/icons'

export default function Admins() {
  const {
    admins,
    setAdmins,
    addAdmin,
    updateAdmin,
    deleteAdmin,
    resetOperatorPassword,
    geofences,
    geofencesLoading,
    refreshGeofences,
    currentUser,
    showToast,
  } = useFleet()
  const [isLoading, setIsLoading] = useState(true)
  const [selectedAdmin, setSelectedAdmin] = useState(null)
  const [isEditing, setIsEditing] = useState(false)
  const [isAdding, setIsAdding] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [confirmDeleteId, setConfirmDeleteId] = useState(null)
  const [showMatrixModal, setShowMatrixModal] = useState(false)
  useScrollLock(showMatrixModal)

  useEffect(() => {
    if (geofences.length === 0 && !geofencesLoading) {
      refreshGeofences?.().catch(() => {})
    }
  }, [geofences.length, geofencesLoading, refreshGeofences])

  useEffect(() => {
    let active = true
    setIsLoading(true)
    authApi.listAdmins()
      .then(({ data = [] }) => {
        if (!active) return
        setAdmins(data.map(normalizeAdminUser))
      })
      .catch((error) => showToast?.(error.message || 'Unable to load members'))
      .finally(() => { if (active) setIsLoading(false) })
    return () => { active = false }
  }, [setAdmins, showToast])

  // Form states matching backend schema
  const [formName, setFormName] = useState('')
  const [formEmail, setFormEmail] = useState('')
  const [formPhone, setFormPhone] = useState('')
  const [formRole, setFormRole] = useState('operator')
  const [formDepot, setFormDepot] = useState(ALL_DEPOTS_LABEL)
  const [formActive, setFormActive] = useState(true)
  const [formPassword, setFormPassword] = useState('')
  const [formConfirmPassword, setFormConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [formSendInvite, setFormSendInvite] = useState(true)

  // Dedicated operator password reset state (Edit mode only)
  const [opPassword, setOpPassword] = useState('')
  const [opConfirmPassword, setOpConfirmPassword] = useState('')
  const [showOpPassword, setShowOpPassword] = useState(false)
  const [showOpConfirmPassword, setShowOpConfirmPassword] = useState(false)
  const [opSendEmail, setOpSendEmail] = useState(true)
  const [isResettingPassword, setIsResettingPassword] = useState(false)

  const callerId = currentUser ? String(currentUser.id ?? currentUser._id ?? '') : ''
  const callerRole = toUiRole(currentUser?.role)
  const callerDepotIds = Array.isArray(currentUser?.depotIds) ? currentUser.depotIds : []
  const callerHasAllDepots = callerRole === 'superadmin' || callerDepotIds.includes('*')
  const activeSuperAdminCount = admins.filter((a) => a.role === 'superadmin' && a.active !== false).length

  const isEditingSelf = Boolean(isEditing && selectedAdmin && selectedAdmin.id === callerId)
  const isLastActiveSuperAdmin = Boolean(
    isEditing &&
    selectedAdmin &&
    selectedAdmin.role === 'superadmin' &&
    selectedAdmin.active !== false &&
    activeSuperAdminCount <= 1
  )

  const geofenceDepotNames = (() => {
    const depotZones = geofences.filter((g) => g?.type === 'Depot')
    const source = depotZones.length > 0 ? depotZones : geofences
    const unique = new Set(
      source
        .map((g) => String(g?.hubName || g?.name || '').trim())
        .filter(Boolean)
    )
    return Array.from(unique).sort((a, b) => a.localeCompare(b))
  })()

  const availableDepotOptions = (() => {
    const merged = []
    if (callerHasAllDepots) {
      merged.push(ALL_DEPOTS_LABEL, ...geofenceDepotNames)
    } else {
      const allowedLower = new Set(callerDepotIds.map((id) => String(id).toLowerCase().trim()))
      for (const name of geofenceDepotNames) {
        if (allowedLower.has(name.toLowerCase())) merged.push(name)
      }
      for (const id of callerDepotIds) {
        if (id && id !== '*' && !merged.some((m) => m.toLowerCase() === String(id).toLowerCase())) {
          merged.push(id)
        }
      }
    }
    if (formDepot && !merged.includes(formDepot)) {
      merged.unshift(formDepot)
    }
    return merged.length > 0 ? merged : [ALL_DEPOTS_LABEL]
  })()

  const closeForm = () => {
    setIsAdding(false)
    setIsEditing(false)
    setSelectedAdmin(null)
    setFormPassword('')
    setFormConfirmPassword('')
    setOpPassword('')
    setOpConfirmPassword('')
    setOpSendEmail(true)
  }

  const startAdd = () => {
    setFormName('')
    setFormEmail('')
    setFormPhone('')
    setFormRole('operator')
    setFormDepot(callerHasAllDepots ? ALL_DEPOTS_LABEL : (callerDepotIds[0] || geofenceDepotNames[0] || ALL_DEPOTS_LABEL))
    setFormActive(true)
    setFormPassword('')
    setFormConfirmPassword('')
    setShowPassword(false)
    setShowConfirmPassword(false)
    setFormSendInvite(true)
    setOpPassword('')
    setOpConfirmPassword('')
    setIsAdding(true)
    setIsEditing(false)
    setSelectedAdmin(null)
  }

  const startEdit = (admin) => {
    setSelectedAdmin(admin)
    setFormName(admin.name || '')
    setFormEmail(admin.email || '')
    setFormPhone(admin.phone && admin.phone !== '—' ? admin.phone : '')
    setFormRole(admin.role || 'operator')
    setFormDepot(admin.depot || ALL_DEPOTS_LABEL)
    setFormActive(admin.active !== false)
    setFormPassword('')
    setFormConfirmPassword('')
    setShowPassword(false)
    setShowConfirmPassword(false)
    setFormSendInvite(false)
    setOpPassword('')
    setOpConfirmPassword('')
    setShowOpPassword(false)
    setShowOpConfirmPassword(false)
    setOpSendEmail(true)
    setIsEditing(true)
    setIsAdding(false)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const trimmedName = formName.trim()
    if (!validateAdminName(trimmedName)) {
      showToast?.('Name must be between 6 and 20 characters')
      return
    }
    if (!validateAdminPhone(formPhone)) {
      showToast?.('Please enter a valid phone number (or leave blank to clear)')
      return
    }

    const depotIds = depotLabelToIds(formDepot)

    if (isAdding) {
      if (!formEmail.trim()) {
        showToast?.('Email address is required')
        return
      }
      if (!validateAdminPassword(formPassword)) {
        showToast?.('Password must be at least 6 characters with uppercase, lowercase, number, and special character')
        return
      }
      if (formPassword !== formConfirmPassword) {
        showToast?.('Passwords do not match')
        return
      }

      setIsSaving(true)
      try {
        await addAdmin({
          name: trimmedName,
          email: formEmail.trim().toLowerCase(),
          phone: formPhone.trim(),
          password: formPassword,
          role: toApiRole(formRole),
          depotIds,
          sendEmail: formSendInvite,
        })
        closeForm()
      } catch {
        // Toast already shown by FleetContext
      } finally {
        setIsSaving(false)
      }
      return
    }

    if (isEditing && selectedAdmin) {
      setIsSaving(true)
      try {
        const updated = await updateAdmin(selectedAdmin.id, {
          name: trimmedName,
          phone: formPhone.trim(),
          role: toApiRole(formRole),
          depotIds,
          active: formActive,
        })
        setSelectedAdmin(updated)
        closeForm()
      } catch {
        // Toast already shown by FleetContext
      } finally {
        setIsSaving(false)
      }
    }
  }

  const handleOperatorPasswordReset = async (e) => {
    e.preventDefault()
    if (!selectedAdmin) return
    if (!validateAdminPassword(opPassword)) {
      showToast?.('Password must be at least 6 characters with uppercase, lowercase, number, and special character')
      return
    }
    if (opPassword !== opConfirmPassword) {
      showToast?.('Passwords do not match')
      return
    }
    setIsResettingPassword(true)
    try {
      await resetOperatorPassword(selectedAdmin.id, opPassword, opConfirmPassword, opSendEmail)
      setOpPassword('')
      setOpConfirmPassword('')
    } catch {
      // Toast already shown by FleetContext
    } finally {
      setIsResettingPassword(false)
    }
  }

  const getDeleteRestriction = (admin) => {
    if (admin.id === callerId) return 'Cannot delete your own account'
    if (callerRole === 'admin' && admin.role === 'superadmin') return 'Only super admins can manage super admin accounts'
    if (admin.role === 'superadmin' && admin.active !== false && activeSuperAdminCount <= 1) {
      return 'Cannot delete the last active super admin'
    }
    return ''
  }

  const handleDelete = async (adminId) => {
    setDeletingId(adminId)
    try {
      await deleteAdmin(adminId)
      if (selectedAdmin?.id === adminId) {
        closeForm()
      }
    } catch {
      // Toast already shown by FleetContext
    } finally {
      setDeletingId(null)
      setConfirmDeleteId(null)
    }
  }

  const getRoleMeta = (r) => {
    const matched = ROLES.find((role) => role.value === r)
    return matched || { label: r, color: 'text-lo', bg: 'bg-panel-2', scope: 'Standard Access' }
  }

  const inputCls =
    'w-full rounded-md border border-line bg-panel-2 px-3 py-1.75 text-[12.5px] text-hi outline-none focus:border-line focus:outline-none transition-colors'

  return (
    <div data-component="AdminsPage" data-slot="page-layout" className="flex min-h-0 flex-1 flex-col md:overflow-hidden">
      <Topbar title="Admin Management" subtitle="Manage organization members, roles, and resource access policies" />

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-4 pb-24 py-5 sm:px-6 md:pb-5 xl:flex-row xl:overflow-hidden">
        {/* Left Side: Admins List */}
        <div className="flex flex-1 flex-col overflow-hidden rounded-xl border border-line bg-panel">
          <div className="flex items-center justify-between border-b border-line-soft px-4 py-3.25">
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-accent" strokeWidth={2} />
              <span className="font-display text-[13.5px] font-semibold">Active Members</span>
            </div>
            <button
              data-action="open-add-admin"
              onClick={startAdd}
              className="flex items-center gap-1 rounded-lg bg-accent/15 px-2.5 py-1 text-[11px] font-medium text-accent hover:bg-accent/25 transition-colors cursor-pointer"
            >
              <Plus className="h-3 w-3" strokeWidth={2.5} />
              Add Member
            </button>
          </div>

          <div className="flex-1 overflow-auto">
            <table className="w-full min-w-[780px] border-collapse">
              <thead>
                <tr>
                  {['Member & Details', 'Role', 'Assigned Depot / Hub', 'Status', 'Joined', ''].map((h) => (
                    <th
                      key={h}
                      className="sticky top-0 z-10 border-b border-line-soft bg-panel px-4 py-2.5 text-left text-[10px] font-semibold uppercase tracking-wide text-dim"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  [1, 2, 3, 4, 5].map((i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="border-b border-line-soft px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="h-8.5 w-8.5 rounded-lg bg-panel-2" />
                          <div className="space-y-1.5">
                            <div className="h-3.5 w-28 rounded-xs bg-panel-2" />
                            <div className="h-2.5 w-36 rounded-xs bg-panel-2/60" />
                          </div>
                        </div>
                      </td>
                      <td className="border-b border-line-soft px-4 py-3">
                        <div className="h-5 w-20 rounded-full bg-panel-2" />
                      </td>
                      <td className="border-b border-line-soft px-4 py-3">
                        <div className="h-3.5 w-24 rounded-xs bg-panel-2" />
                      </td>
                      <td className="border-b border-line-soft px-4 py-3">
                        <div className="h-3.5 w-20 rounded-xs bg-panel-2" />
                      </td>
                      <td className="border-b border-line-soft px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          <div className="h-6 w-6 rounded-md bg-panel-2" />
                          <div className="h-6 w-6 rounded-md bg-panel-2" />
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  admins.map((admin) => {
                    const roleMeta = getRoleMeta(admin.role)
                    const isPendingDelete = confirmDeleteId === admin.id

                    return (
                      <tr key={admin.id} className="hover:bg-hover group transition-colors">
                        <td className="border-b border-line-soft px-4 py-2.5">
                          <div className="flex items-center gap-3">
                            <div className="flex h-8.5 w-8.5 items-center justify-center rounded-lg border border-line bg-panel-2 font-display text-[11px] font-bold text-lo shrink-0">
                              {admin.initials}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-[12.5px] font-semibold text-hi truncate">{admin.name}</span>
                                {admin.jobTitle && admin.jobTitle !== '—' && (
                                  <span className="text-[10.5px] font-medium text-dim">• {admin.jobTitle}</span>
                                )}
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 text-[10.5px] text-dim">
                                <span>{admin.email}</span>
                                {admin.phone && admin.phone !== '—' && (
                                  <>
                                    <span>•</span>
                                    <span className="font-mono">{admin.phone}</span>
                                  </>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="border-b border-line-soft px-4 py-2.5">
                          <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold capitalize ${roleMeta.bg} ${roleMeta.color}`}>
                            {roleMeta.label}
                          </span>
                        </td>
                        <td className="border-b border-line-soft px-4 py-2.5 font-mono text-[11.5px] text-lo">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="h-3 w-3 text-dim shrink-0" />
                            <span className="truncate" title={(admin.depotIds || []).join(', ')}>{admin.depot || 'All Depots (Global)'}</span>
                          </div>
                        </td>
                        <td className="border-b border-line-soft px-4 py-2.5">
                          <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${admin.active === false ? 'bg-red/10 text-red' : 'bg-green/10 text-green'}`}>
                            {admin.active === false ? 'Inactive' : 'Active'}
                          </span>
                        </td>
                        <td className="border-b border-line-soft px-4 py-2.5 font-mono text-[11.5px] text-dim">
                          {admin.joinedAt || '—'}
                        </td>
                        <td className="border-b border-line-soft px-4 py-2.5 text-right">
                          {isPendingDelete ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <span className="text-[10px] font-medium text-red">Confirm?</span>
                              <button
                                type="button"
                                data-action="confirm-delete-admin"
                                disabled={deletingId === admin.id}
                                onClick={() => handleDelete(admin.id)}
                                className="rounded bg-red/10 px-1.5 py-0.5 text-[10.5px] font-semibold text-red hover:bg-red/20 disabled:opacity-50 cursor-pointer"
                              >
                                {deletingId === admin.id ? 'Removing...' : 'Yes'}
                              </button>
                              <button
                                type="button"
                                data-action="cancel-delete-admin"
                                disabled={deletingId === admin.id}
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded border border-line bg-panel-2 px-1.5 py-0.5 text-[10.5px] text-lo hover:bg-hover disabled:opacity-50 cursor-pointer"
                              >
                                No
                              </button>
                            </div>
                          ) : (() => {
                            const deleteRestriction = getDeleteRestriction(admin)
                            const deleteDisabled = Boolean(deleteRestriction)
                            return (
                              <div className="flex items-center justify-end gap-2 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
                                <button
                                  type="button"
                                  data-action="edit-admin"
                                  onClick={() => startEdit(admin)}
                                  className="flex h-6 w-6 items-center justify-center rounded-md border border-line bg-panel-2 text-dim hover:text-accent hover:border-accent/30 cursor-pointer"
                                  title="Edit Member"
                                >
                                  <Edit2 className="h-3 w-3" strokeWidth={2} />
                                </button>
                                <button
                                  type="button"
                                  data-action="initiate-delete-admin"
                                  disabled={deleteDisabled}
                                  onClick={() => setConfirmDeleteId(admin.id)}
                                  className={`flex h-6 w-6 items-center justify-center rounded-md border border-line bg-panel-2 text-dim ${
                                    deleteDisabled
                                      ? 'opacity-40 cursor-not-allowed'
                                      : 'hover:text-red hover:border-red/30 cursor-pointer'
                                  }`}
                                  title={deleteRestriction || 'Delete Member'}
                                >
                                  <Trash2 className="h-3 w-3" strokeWidth={2} />
                                </button>
                              </div>
                            )
                          })()}
                        </td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Side: Add/Edit Panel */}
        {(isAdding || isEditing) && (
          <aside className="flex max-h-[85vh] w-full flex-col overflow-y-auto rounded-xl border border-line bg-panel xl:max-h-none xl:w-110">
            <div className="flex items-center justify-between border-b border-line-soft px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-accent" strokeWidth={2} />
                <span className="font-display text-[13.5px] font-bold">
                  {isAdding ? 'Add Team Member' : 'Edit Member'}
                </span>
              </div>
              <button
                type="button"
                data-action="close-admin-form"
                onClick={closeForm}
                className="flex h-6 w-6 items-center justify-center rounded-md border border-line bg-panel-2 text-lo hover:bg-hover hover:text-hi cursor-pointer"
              >
                <X className="h-3 w-3" strokeWidth={2} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              <form onSubmit={handleSave} className="space-y-4">
                {/* 1. Full Name * */}
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-dim">
                    Full Name <span className="text-red-400">*</span>
                  </label>
                  <input
                    required
                    minLength={6}
                    maxLength={20}
                    type="text"
                    placeholder="e.g. Rajesh Deshmukh"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className={inputCls}
                  />
                  {formName && !validateAdminName(formName) && (
                    <p className="mt-1 text-[10.5px] text-amber">Name must be between 6 and 20 characters.</p>
                  )}
                </div>

                {/* 2. Email Address * */}
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-dim">
                    Email Address <span className="text-red-400">*</span>
                  </label>
                  <input
                    required
                    disabled={isEditing}
                    type="email"
                    placeholder="e.g. rajesh@fleetcontrol.io"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    className={`${inputCls} ${isEditing ? 'opacity-60 cursor-not-allowed' : ''}`}
                  />
                  {isEditing && (
                    <p className="mt-1 text-[10.5px] text-dim">Email address cannot be changed after account creation.</p>
                  )}
                </div>

                {/* 3. Phone Number (Optional) */}
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-dim">
                    Phone Number <span className="font-normal normal-case text-dim">(Optional)</span>
                  </label>
                  <input
                    type="tel"
                    placeholder="e.g. +91 98765 43210 (leave blank to clear)"
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    className={inputCls}
                  />
                  {formPhone && !validateAdminPhone(formPhone) && (
                    <p className="mt-1 text-[10.5px] text-amber">Enter 7–25 valid phone characters (at least 7 digits).</p>
                  )}
                </div>

                {/* 4. System Role * */}
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-dim">
                    System Role <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={formRole}
                    disabled={isEditingSelf || isLastActiveSuperAdmin}
                    onChange={(e) => setFormRole(e.target.value)}
                    className={`${inputCls} ${isEditingSelf || isLastActiveSuperAdmin ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    {ROLES.filter((r) => {
                      if (isAdding) return r.value !== 'superadmin'
                      if (r.value === 'superadmin') return callerRole === 'superadmin' || selectedAdmin?.role === 'superadmin'
                      return true
                    }).map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label} ({r.scope})
                      </option>
                    ))}
                  </select>
                  {isEditingSelf && (
                    <p className="mt-1 text-[10.5px] text-dim">You cannot change your own role.</p>
                  )}
                  {!isEditingSelf && isLastActiveSuperAdmin && (
                    <p className="mt-1 text-[10.5px] text-dim">The last active super admin role cannot be changed.</p>
                  )}
                </div>

                {/* 5. Assigned Depot / Hub * */}
                <div>
                  <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-dim">
                    Assigned Depot / Hub <span className="text-red-400">*</span>
                  </label>
                  <select
                    value={formDepot}
                    onChange={(e) => setFormDepot(e.target.value)}
                    className={inputCls + ' cursor-pointer'}
                  >
                    {availableDepotOptions.map((dep) => (
                      <option key={dep} value={dep}>
                        {dep}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 6. Account Status (Edit mode only) */}
                {isEditing && (
                  <div className="rounded-lg border border-line-soft bg-panel-2/40 p-3">
                    <label className={`flex items-start gap-2.5 text-[12px] text-hi select-none ${isEditingSelf || isLastActiveSuperAdmin ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'}`}>
                      <input
                        type="checkbox"
                        disabled={isEditingSelf || isLastActiveSuperAdmin}
                        checked={formActive}
                        onChange={(e) => setFormActive(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-line bg-panel-2 text-accent accent-accent focus:ring-0 cursor-pointer disabled:cursor-not-allowed"
                      />
                      <div className="flex flex-col">
                        <span className="font-medium text-hi">Account Active</span>
                        <span className="text-[10.5px] text-dim">
                          {isEditingSelf
                            ? 'You cannot deactivate your own account.'
                            : isLastActiveSuperAdmin
                              ? 'Cannot deactivate the last active super admin.'
                              : 'Inactive members cannot sign in or reset passwords.'}
                        </span>
                      </div>
                    </label>
                  </div>
                )}

                {/* 7. Password & Email Invitation (Add mode only) */}
                {isAdding && (
                  <>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-dim">
                        Password <span className="text-red-400">*</span>
                      </label>
                      <div className="relative">
                        <input
                          required
                          type={showPassword ? 'text' : 'password'}
                          placeholder="Min. 6 chars (upper, lower, number, symbol)"
                          value={formPassword}
                          onChange={(e) => setFormPassword(e.target.value)}
                          className={`${inputCls} pr-9`}
                          minLength={6}
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dim hover:text-hi transition-colors cursor-pointer"
                          tabIndex={-1}
                          title={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      {formPassword && !validateAdminPassword(formPassword) && (
                        <p className="mt-1 text-[10.5px] text-amber">
                          Must include uppercase, lowercase, number, and special character.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-dim">
                        Confirm Password <span className="text-red-400">*</span>
                      </label>
                      <div className="relative">
                        <input
                          required
                          type={showConfirmPassword ? 'text' : 'password'}
                          placeholder="Confirm password"
                          value={formConfirmPassword}
                          onChange={(e) => setFormConfirmPassword(e.target.value)}
                          className={`${inputCls} pr-9`}
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dim hover:text-hi transition-colors cursor-pointer"
                          tabIndex={-1}
                          title={showConfirmPassword ? 'Hide password' : 'Show password'}
                        >
                          {showConfirmPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      {formConfirmPassword && formPassword !== formConfirmPassword && (
                        <p className="mt-1 text-[11px] text-red">Passwords do not match</p>
                      )}
                    </div>

                    <div className="rounded-lg border border-line-soft bg-panel-2/40 p-3">
                      <label className="flex items-start gap-2.5 text-[12px] text-hi cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={formSendInvite}
                          onChange={(e) => setFormSendInvite(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded border-line bg-panel-2 text-accent accent-accent focus:ring-0 cursor-pointer"
                        />
                        <div className="flex flex-col">
                          <span className="font-medium text-hi">Send login credentials by email</span>
                          <span className="text-[10.5px] text-dim">An onboarding email with sign-in details will be dispatched.</span>
                        </div>
                      </label>
                    </div>
                  </>
                )}

                {/* Role Access Privileges Summary Card */}
                {(() => {
                  const currentRoleMeta = ROLES.find((r) => r.value === formRole) || ROLES[2]
                  return (
                    <div className="rounded-xl border border-line bg-panel-2/60 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10.5px] font-semibold uppercase tracking-wider text-dim">
                          Included Privileges
                        </span>
                        <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${currentRoleMeta.bg} ${currentRoleMeta.color}`}>
                          {currentRoleMeta.scope}
                        </span>
                      </div>

                      <p className="text-[11.5px] text-lo leading-relaxed">
                        {currentRoleMeta.description}
                      </p>

                      <div className="space-y-2 border-t border-line-soft pt-3">
                        {currentRoleMeta.permissionsList.map((permText, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-[11.5px] text-hi">
                            <div className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent/15 text-accent">
                              <Check className="h-2.5 w-2.5" strokeWidth={3} />
                            </div>
                            <span className="leading-tight">{permText}</span>
                          </div>
                        ))}
                      </div>

                      <div className="flex items-center gap-2 rounded-lg border border-line-soft bg-panel p-2.5 text-[10.5px] text-dim">
                        <Info className="h-3.5 w-3.5 shrink-0 text-accent" />
                        <span>Role policies are predefined to maintain strict organization security.</span>
                      </div>
                    </div>
                  )
                })()}

                <div className="flex gap-3 pt-3 border-t border-line-soft">
                  <button
                    type="button"
                    data-action="cancel-admin-form"
                    disabled={isSaving}
                    onClick={closeForm}
                    className="flex-1 rounded-lg border border-line bg-panel-2 py-2 text-[12.5px] font-medium text-lo hover:bg-hover disabled:opacity-50 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    data-action="save-admin"
                    disabled={isSaving}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent/20 py-2 text-[12.5px] font-medium text-accent hover:bg-accent/30 disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="h-4 w-4" strokeWidth={2} />
                    {isSaving ? 'Saving...' : isAdding ? 'Create Member' : 'Update Member'}
                  </button>
                </div>
              </form>

              {/* Dedicated Operator Password Reset Section (Edit mode only) */}
              {isEditing && selectedAdmin && (
                selectedAdmin.role === 'operator' && selectedAdmin.active !== false ? (
                  <form
                    onSubmit={handleOperatorPasswordReset}
                    className="space-y-3 rounded-xl border border-line bg-panel-2/40 p-4"
                  >
                    <div className="flex items-center gap-2">
                      <KeyRound className="h-3.5 w-3.5 text-accent" strokeWidth={2} />
                      <span className="font-display text-[12.5px] font-bold text-hi">
                        Reset Operator Password
                      </span>
                    </div>
                    <p className="text-[11px] text-dim leading-relaxed">
                      Set a new password for this operator. Active sessions will be revoked{opSendEmail ? ' and credentials emailed automatically.' : '.'}
                    </p>

                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-dim">
                        New Password <span className="text-red-400">*</span>
                      </label>
                      <div className="relative">
                        <input
                          required
                          type={showOpPassword ? 'text' : 'password'}
                          placeholder="Min. 6 chars (upper, lower, number, symbol)"
                          value={opPassword}
                          onChange={(e) => setOpPassword(e.target.value)}
                          className={`${inputCls} pr-9`}
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowOpPassword(!showOpPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dim hover:text-hi transition-colors cursor-pointer"
                          tabIndex={-1}
                        >
                          {showOpPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      {opPassword && !validateAdminPassword(opPassword) && (
                        <p className="mt-1 text-[10.5px] text-amber">
                          Must include uppercase, lowercase, number, and special character.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold uppercase tracking-wide text-dim">
                        Confirm New Password <span className="text-red-400">*</span>
                      </label>
                      <div className="relative">
                        <input
                          required
                          type={showOpConfirmPassword ? 'text' : 'password'}
                          placeholder="Confirm new password"
                          value={opConfirmPassword}
                          onChange={(e) => setOpConfirmPassword(e.target.value)}
                          className={`${inputCls} pr-9`}
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowOpConfirmPassword(!showOpConfirmPassword)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-dim hover:text-hi transition-colors cursor-pointer"
                          tabIndex={-1}
                        >
                          {showOpConfirmPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                        </button>
                      </div>
                      {opConfirmPassword && opPassword !== opConfirmPassword && (
                        <p className="mt-1 text-[11px] text-red">Passwords do not match</p>
                      )}
                    </div>

                    <div className="rounded-lg border border-line-soft bg-panel p-2.5">
                      <label className="flex items-start gap-2.5 text-[11.5px] text-hi cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={opSendEmail}
                          onChange={(e) => setOpSendEmail(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded border-line bg-panel-2 text-accent accent-accent focus:ring-0 cursor-pointer"
                        />
                        <div className="flex flex-col">
                          <span className="font-medium text-hi">Send credentials by email</span>
                          <span className="text-[10.5px] text-dim">Email the new password and login details to {selectedAdmin.email}.</span>
                        </div>
                      </label>
                    </div>

                    <button
                      type="submit"
                      data-action="reset-operator-password"
                      disabled={isResettingPassword}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-accent/30 bg-accent/15 py-2 text-[12px] font-medium text-accent hover:bg-accent/25 disabled:opacity-50 cursor-pointer"
                    >
                      <KeyRound className="h-3.5 w-3.5" strokeWidth={2} />
                      {isResettingPassword
                        ? (opSendEmail ? 'Resetting & Emailing...' : 'Resetting...')
                        : (opSendEmail ? 'Reset & Email Password' : 'Reset Password')}
                    </button>
                  </form>
                ) : (
                  <div className="flex items-start gap-2 rounded-lg border border-line-soft bg-panel-2/40 p-3 text-[11px] text-dim">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
                    <span>
                      {selectedAdmin.role === 'operator'
                        ? 'Activate this operator account before resetting its password.'
                        : 'Admin and Super Admin passwords cannot be changed here; users must use the email OTP forgot-password flow.'}
                    </span>
                  </div>
                )
              )}
            </div>
          </aside>
        )}
      </div>
      {/* -- Updated Accessibility & Permission Matrix Modal -- */}
      {showMatrixModal && (
        <>
          <div
            onClick={() => setShowMatrixModal(false)}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-[2px] transition-opacity"
          />
          <div className="fixed left-1/2 top-1/2 z-50 max-h-[92dvh] w-[calc(100vw-2rem)] max-w-4xl -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-xl border border-line bg-panel shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-line-soft px-5 py-3.5 bg-panel-2/30">
              <div className="flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/15 text-accent">
                  <ShieldCheck className="h-4 w-4" strokeWidth={2.2} />
                </div>
                <div>
                  <span className="font-display text-[14.5px] font-bold text-hi">
                    Updated Accessibility & Permission Matrix
                  </span>
                  <p className="text-[11px] text-dim">
                    Role-based capabilities across fleet modules (Firmware rollout & remote lock commands removed)
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-action="close-matrix-modal"
                onClick={() => setShowMatrixModal(false)}
                aria-label="Close modal"
                className="flex h-7 w-7 items-center justify-center rounded-md border border-line bg-panel-2 text-lo hover:bg-hover hover:text-hi cursor-pointer"
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            </div>

            {/* Role Scope Highlights */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 border-b border-line-soft bg-panel-2/20">
              {ROLES.map((r) => (
                <div key={r.value} className="rounded-lg border border-line-soft bg-panel p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className={`font-display text-[12px] font-bold ${r.color}`}>{r.label}</span>
                    <span className={`rounded px-1.5 py-0.5 text-[9.5px] font-semibold ${r.bg} ${r.color}`}>
                      {r.scope}
                    </span>
                  </div>
                  <p className="text-[10.5px] text-dim leading-relaxed">{r.description}</p>
                </div>
              ))}
            </div>

            {/* Matrix Table */}
            <div className="flex-1 overflow-auto overscroll-contain p-4">
              <table className="w-full text-left text-[11.5px] border-collapse">
                <thead>
                  <tr className="border-b border-line-soft text-[10.5px] font-semibold uppercase text-dim bg-panel-2/60">
                    <th className="px-3.5 py-2.5">Feature / UI Module</th>
                    <th className="px-3.5 py-2.5 text-accent">Super Admin</th>
                    <th className="px-3.5 py-2.5 text-green">Admin (Fleet Mgr)</th>
                    <th className="px-3.5 py-2.5 text-amber">Operator (Monitor)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft/60 font-sans">
                  {PERMISSION_MATRIX.map((row, idx) => {
                    const badgeCls = (val) => {
                      if (val.includes('Full') || val.includes('Add, Edit, Delete'))
                        return 'text-accent font-semibold'
                      if (val.includes('Restricted') || val.includes('No Access'))
                        return 'text-rose-400 font-medium'
                      if (val.includes('View Only') || val.includes('Read Only'))
                        return 'text-amber-400 font-medium'
                      return 'text-lo'
                    }

                    return (
                      <tr key={idx} className="hover:bg-panel-2/40 transition-colors">
                        <td className="px-3.5 py-2.5 font-medium text-hi">{row.module}</td>
                        <td className={`px-3.5 py-2.5 ${badgeCls(row.superadmin)}`}>
                          {row.superadmin}
                        </td>
                        <td className={`px-3.5 py-2.5 ${badgeCls(row.admin)}`}>
                          {row.admin}
                        </td>
                        <td className={`px-3.5 py-2.5 ${badgeCls(row.operator)}`}>
                          {row.operator}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-line-soft bg-panel-2/30 px-5 py-3">
              <span className="text-[11px] text-dim">
                Permissions are aligned with current frontend capabilities.
              </span>
              <button
                type="button"
                data-action="close-matrix-modal"
                onClick={() => setShowMatrixModal(false)}
                className="rounded-lg bg-accent/20 px-4 py-1.5 text-[12px] font-medium text-accent hover:bg-accent/30 cursor-pointer transition-colors"
              >
                Close Matrix
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
