const defaultApiBase = import.meta.env.DEV ? '' : 'https://fleet-api.electrie.in'
const API_BASE = (import.meta.env.VITE_AUTH_API_BASE_URL || defaultApiBase).replace(/\/$/, '')

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })
  const body = await response.json().catch(() => ({}))
  if (!response.ok || body.success === false) {
    throw new Error(body.message || `Request failed (${response.status})`)
  }
  return body
}

export const authApi = {
  login: (email, password) => request('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  me: () => request('/auth/me'),
  permissions: () => request('/permissions/me'),
  logout: () => request('/auth/logout', { method: 'POST' }),
  requestPasswordReset: (email) => request('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (otp, newPassword, confirmPassword) => request('/auth/reset-password-otp', {
    method: 'POST', body: JSON.stringify({ otp, newPassword, confirmPassword }),
  }),
  listAdmins: () => request('/admins'),
  createAdmin: (data) => request('/admins', { method: 'POST', body: JSON.stringify(data) }),
  updateAdmin: (id, data) => request(`/admins/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteAdmin: (id) => request(`/admins/${id}`, { method: 'DELETE' }),
  resetOperatorPassword: (id, password, confirmPassword, sendEmail = true) => request(`/admins/${id}/password-reset`, {
    method: 'POST',
    body: JSON.stringify({ password, confirmPassword, sendEmail }),
  }),
}
