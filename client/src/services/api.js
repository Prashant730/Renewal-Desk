const TOKEN_KEY = 'renewal-token'
const USER_KEY = 'renewal-user'

export function readSession() {
  const token = localStorage.getItem(TOKEN_KEY)
  const savedUser = localStorage.getItem(USER_KEY)

  if (!token || !savedUser) return null

  try {
    return { token, user: JSON.parse(savedUser) }
  } catch {
    clearSession()
    return null
  }
}

export function saveSession(session) {
  localStorage.setItem(TOKEN_KEY, session.token)
  localStorage.setItem(USER_KEY, JSON.stringify(session.user))
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

export async function request(path, { token, ...options } = {}) {
  const headers = new Headers(options.headers)
  if (options.body) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  const response = await fetch(`/api${path}`, { ...options, headers })
  const payload = response.status === 204 ? null : await response.json()

  if (!response.ok) {
    const details = payload?.error?.details
    const message = [payload?.error?.message, ...(Array.isArray(details) ? details : [])]
      .filter(Boolean)
      .join('. ')
    const error = new Error(message || `Request failed (${response.status})`)
    error.status = response.status
    throw error
  }

  return payload
}
