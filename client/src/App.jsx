import { useEffect, useMemo, useState } from 'react'
import './App.css'

const RENEWAL_TYPES = ['domain', 'ssl', 'subscription']
const RENEWAL_STATUSES = ['active', 'renewed', 'cancelled']

function readSession() {
  const token = localStorage.getItem('renewal-token')
  const savedUser = localStorage.getItem('renewal-user')

  if (!token || !savedUser) return null

  try {
    return { token, user: JSON.parse(savedUser) }
  } catch {
    localStorage.removeItem('renewal-token')
    localStorage.removeItem('renewal-user')
    return null
  }
}

async function request(path, { token, ...options } = {}) {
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

function toFormValues(renewal) {
  if (!renewal) {
    return {
      name: '',
      type: 'subscription',
      provider: '',
      identifier: '',
      renewalDate: '',
      amount: '',
      currency: 'USD',
      status: 'active',
      autoRenew: false,
      notes: '',
    }
  }

  return {
    name: renewal.name,
    type: renewal.type,
    provider: renewal.provider,
    identifier: renewal.identifier || '',
    renewalDate: renewal.renewalDate.slice(0, 10),
    amount: String(renewal.cost.amount),
    currency: renewal.cost.currency,
    status: renewal.status,
    autoRenew: renewal.autoRenew,
    notes: renewal.notes || '',
  }
}

function formatDate(value) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(new Date(year, month - 1, day))
}

function formatCost(cost) {
  try {
    return new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: cost.currency,
    }).format(cost.amount)
  } catch {
    return `${cost.currency} ${cost.amount.toFixed(2)}`
  }
}

function Field({ label, children, className = '' }) {
  return (
    <label className={`field ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}

function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('login')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const isRegistering = mode === 'register'

  async function handleSubmit(event) {
    event.preventDefault()
    setLoading(true)
    setError('')

    try {
      const result = await request(`/auth/${mode}`, {
        method: 'POST',
        body: JSON.stringify({ ...(isRegistering ? { name } : {}), email, password }),
      })
      onAuthenticated(result)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  function switchMode(nextMode) {
    setMode(nextMode)
    setError('')
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <a className="brand" href="/" aria-label="Renewal Desk home">
          <span className="brand-mark" aria-hidden="true">R</span>
          <span>renewal<span className="brand-light">desk</span></span>
        </a>
        <div className="auth-intro">
          <p className="eyebrow">YOUR SUBSCRIPTIONS, IN SYNC</p>
          <h1>{isRegistering ? 'Create your account' : 'Welcome back'}</h1>
          <p className="muted">
            {isRegistering
              ? 'Keep every important renewal in one clear place.'
              : 'Sign in to see what is coming up next.'}
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegistering && (
            <Field label="Name">
              <input
                autoComplete="name"
                maxLength="100"
                onChange={(event) => setName(event.target.value)}
                required
                value={name}
              />
            </Field>
          )}
          <Field label="Email address">
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              required
              type="email"
              value={email}
            />
          </Field>
          <Field label="Password">
            <input
              autoComplete={isRegistering ? 'new-password' : 'current-password'}
              maxLength="128"
              minLength={isRegistering ? 8 : undefined}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </Field>
          {error && <p className="message message-error" role="alert">{error}</p>}
          <button className="button button-primary button-wide" disabled={loading} type="submit">
            {loading ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          {isRegistering ? 'Already have an account?' : 'New to Renewal Desk?'}{' '}
          <button
            className="text-button"
            onClick={() => switchMode(isRegistering ? 'login' : 'register')}
            type="button"
          >
            {isRegistering ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </section>
      <p className="auth-footnote">A little more calm around every renewal.</p>
    </main>
  )
}

function RenewalForm({ initialValue, saving, error, onCancel, onSubmit }) {
  const [values, setValues] = useState(() => toFormValues(initialValue))

  function update(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function handleSubmit(event) {
    event.preventDefault()
    onSubmit({
      name: values.name.trim(),
      type: values.type,
      provider: values.provider.trim(),
      identifier: values.identifier.trim(),
      renewalDate: values.renewalDate,
      cost: {
        amount: Number(values.amount),
        currency: values.currency.trim().toUpperCase(),
      },
      status: values.status,
      autoRenew: values.autoRenew,
      notes: values.notes.trim(),
    })
  }

  return (
    <div className="dialog-backdrop" role="presentation">
      <section
        aria-labelledby="renewal-form-title"
        aria-modal="true"
        className="dialog-card"
        role="dialog"
      >
        <div className="dialog-heading">
          <div>
            <p className="eyebrow">{initialValue ? 'UPDATE DETAILS' : 'ADD TO YOUR TRACKER'}</p>
            <h2 id="renewal-form-title">{initialValue ? 'Edit renewal' : 'Add a renewal'}</h2>
          </div>
          <button aria-label="Close form" className="icon-button" onClick={onCancel} type="button">
            ×
          </button>
        </div>

        <form className="renewal-form" onSubmit={handleSubmit}>
          <Field className="field-span" label="Name">
            <input maxLength="120" onChange={(event) => update('name', event.target.value)} required value={values.name} />
          </Field>
          <Field label="Type">
            <select onChange={(event) => update('type', event.target.value)} value={values.type}>
              {RENEWAL_TYPES.map((type) => (
                <option key={type} value={type}>{type === 'ssl' ? 'SSL' : type}</option>
              ))}
            </select>
          </Field>
          <Field label="Provider">
            <input maxLength="120" onChange={(event) => update('provider', event.target.value)} required value={values.provider} />
          </Field>
          <Field label="Identifier">
            <input maxLength="255" onChange={(event) => update('identifier', event.target.value)} value={values.identifier} />
          </Field>
          <Field label="Renewal date">
            <input onChange={(event) => update('renewalDate', event.target.value)} required type="date" value={values.renewalDate} />
          </Field>
          <Field label="Amount">
            <input
              min="0"
              onChange={(event) => update('amount', event.target.value)}
              required
              step="0.01"
              type="number"
              value={values.amount}
            />
          </Field>
          <Field label="Currency">
            <input
              maxLength="3"
              minLength="3"
              onChange={(event) => update('currency', event.target.value)}
              pattern="[A-Za-z]{3}"
              required
              value={values.currency}
            />
          </Field>
          <Field label="Status">
            <select onChange={(event) => update('status', event.target.value)} value={values.status}>
              {RENEWAL_STATUSES.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </Field>
          <label className="checkbox-field field-span">
            <input
              checked={values.autoRenew}
              onChange={(event) => update('autoRenew', event.target.checked)}
              type="checkbox"
            />
            <span>Renews automatically</span>
          </label>
          <Field className="field-span" label="Notes">
            <textarea
              maxLength="1000"
              onChange={(event) => update('notes', event.target.value)}
              rows="3"
              value={values.notes}
            />
          </Field>
          {error && <p className="message message-error field-span" role="alert">{error}</p>}
          <div className="form-actions field-span">
            <button className="button button-quiet" onClick={onCancel} type="button">Cancel</button>
            <button className="button button-primary" disabled={saving} type="submit">
              {saving ? 'Saving…' : initialValue ? 'Save changes' : 'Add renewal'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function RenewalCard({ renewal, onEdit, onDelete, deleting }) {
  return (
    <article className="renewal-card">
      <div className="renewal-main">
        <div className={`type-icon type-${renewal.type}`} aria-hidden="true">
          {renewal.type === 'domain' ? 'D' : renewal.type === 'ssl' ? 'S' : '↻'}
        </div>
        <div className="renewal-title">
          <div className="renewal-name-row">
            <h3>{renewal.name}</h3>
            <span className={`status-pill status-${renewal.status}`}>{renewal.status}</span>
          </div>
          <p>{renewal.provider}{renewal.identifier ? ` · ${renewal.identifier}` : ''}</p>
        </div>
      </div>
      <div className="renewal-detail">
        <span className="detail-label">RENEWS</span>
        <strong>{formatDate(renewal.renewalDate)}</strong>
      </div>
      <div className="renewal-detail renewal-cost">
        <span className="detail-label">COST</span>
        <strong>{formatCost(renewal.cost)}</strong>
      </div>
      <div className="renewal-actions">
        {renewal.autoRenew && <span className="auto-renew">Auto-renew</span>}
        <button aria-label={`Edit ${renewal.name}`} className="icon-button" onClick={() => onEdit(renewal)} type="button">
          Edit
        </button>
        <button
          aria-label={`Delete ${renewal.name}`}
          className="icon-button icon-button-danger"
          disabled={deleting}
          onClick={() => onDelete(renewal)}
          type="button"
        >
          {deleting ? '…' : 'Delete'}
        </button>
      </div>
    </article>
  )
}

function Dashboard({ session, onLogout }) {
  const [renewals, setRenewals] = useState([])
  const [loading, setLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingRenewal, setEditingRenewal] = useState(null)
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [nameSearch, setNameSearch] = useState('')
  const [dueFilter, setDueFilter] = useState('all')

  useEffect(() => {
    const controller = new AbortController()
    let current = true
    const query = dueFilter === 'all' ? '' : `?dueWithinDays=${dueFilter}`

    request(`/renewals${query}`, { token: session.token, signal: controller.signal })
      .then((result) => {
        if (current) setRenewals(result.renewals)
      })
      .catch((error) => {
        if (current && error.name !== 'AbortError') {
          if (error.status === 401) onLogout()
          else setDashboardError(error.message)
        }
      })
      .finally(() => {
        if (current) setLoading(false)
      })

    return () => {
      current = false
      controller.abort()
    }
  }, [dueFilter, onLogout, session.token])

  async function refreshRenewals() {
    setLoading(true)
    setDashboardError('')
    const query = dueFilter === 'all' ? '' : `?dueWithinDays=${dueFilter}`

    try {
      const result = await request(`/renewals${query}`, { token: session.token })
      setRenewals(result.renewals)
    } catch (error) {
      if (error.status === 401) onLogout()
      else setDashboardError(error.message)
    } finally {
      setLoading(false)
    }
  }

  const filteredRenewals = useMemo(() => {
    const search = nameSearch.trim().toLowerCase()
    return renewals.filter((renewal) => (
      (typeFilter === 'all' || renewal.type === typeFilter) &&
      (statusFilter === 'all' || renewal.status === statusFilter) &&
      (!search || renewal.name.toLowerCase().includes(search))
    ))
  }, [nameSearch, renewals, statusFilter, typeFilter])

  function openCreateForm() {
    setEditingRenewal(null)
    setFormError('')
    setFormOpen(true)
  }

  function openEditForm(renewal) {
    setEditingRenewal(renewal)
    setFormError('')
    setFormOpen(true)
  }

  async function saveRenewal(values) {
    setSaving(true)
    setFormError('')
    const path = editingRenewal ? `/renewals/${editingRenewal._id}` : '/renewals'

    try {
      await request(path, {
        token: session.token,
        method: editingRenewal ? 'PUT' : 'POST',
        body: JSON.stringify(values),
      })
      setFormOpen(false)
      await refreshRenewals()
    } catch (error) {
      if (error.status === 401) onLogout()
      else setFormError(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function deleteRenewal(renewal) {
    if (!window.confirm(`Delete "${renewal.name}"? This cannot be undone.`)) return

    setDeletingId(renewal._id)
    setDashboardError('')
    try {
      await request(`/renewals/${renewal._id}`, { token: session.token, method: 'DELETE' })
      await refreshRenewals()
    } catch (error) {
      if (error.status === 401) onLogout()
      else setDashboardError(error.message)
    } finally {
      setDeletingId('')
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Renewal Desk home">
          <span className="brand-mark" aria-hidden="true">R</span>
          <span>renewal<span className="brand-light">desk</span></span>
        </a>
        <div className="account-menu">
          <span className="user-email">{session.user.email}</span>
          <button className="button button-quiet button-small" onClick={onLogout} type="button">
            Log out
          </button>
        </div>
      </header>

      <section className="dashboard-content">
        <div className="dashboard-heading">
          <div>
            <p className="eyebrow">YOUR RENEWAL OVERVIEW</p>
            <h1>Stay ahead of the date.</h1>
            <p className="muted">Hi {session.user.name.trim()}, here’s what’s on your calendar.</p>
          </div>
          <button className="button button-primary add-button" onClick={openCreateForm} type="button">
            <span aria-hidden="true">+</span> Add renewal
          </button>
        </div>

        <section aria-label="Renewal filters" className="filter-panel">
          <Field className="search-field" label="Search by name">
            <input
              onChange={(event) => setNameSearch(event.target.value)}
              placeholder="e.g. Website hosting"
              type="search"
              value={nameSearch}
            />
          </Field>
          <Field label="Type">
            <select onChange={(event) => setTypeFilter(event.target.value)} value={typeFilter}>
              <option value="all">All types</option>
              {RENEWAL_TYPES.map((type) => (
                <option key={type} value={type}>{type === 'ssl' ? 'SSL' : type}</option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select onChange={(event) => setStatusFilter(event.target.value)} value={statusFilter}>
              <option value="all">All statuses</option>
              {RENEWAL_STATUSES.map((status) => (
                <option key={status} value={status}>{status}</option>
              ))}
            </select>
          </Field>
          <Field label="Due date">
            <select
              onChange={(event) => {
                setLoading(true)
                setDueFilter(event.target.value)
              }}
              value={dueFilter}
            >
              <option value="all">Any date</option>
              <option value="7">Due in 7 days</option>
              <option value="30">Due in 30 days</option>
            </select>
          </Field>
        </section>

        <div className="list-heading">
          <h2>Your renewals</h2>
          {!loading && <span className="result-count">{filteredRenewals.length} shown</span>}
        </div>

        {dashboardError && (
          <p className="message message-error" role="alert">
            {dashboardError}
            <button className="text-button" onClick={refreshRenewals} type="button">Try again</button>
          </p>
        )}

        {loading ? (
          <div aria-live="polite" className="state-panel">
            <span className="spinner" aria-hidden="true" />
            <p>Loading your renewals…</p>
          </div>
        ) : filteredRenewals.length === 0 ? (
          <div className="state-panel empty-state">
            <span className="empty-mark" aria-hidden="true">✳</span>
            <h3>{renewals.length === 0 && dueFilter === 'all' ? 'Nothing on the calendar yet' : 'No renewals match these filters'}</h3>
            <p>
              {renewals.length === 0 && dueFilter === 'all'
                ? 'Add your first domain, certificate, or subscription to get started.'
                : 'Try changing your search or filters to see more results.'}
            </p>
            {renewals.length === 0 && dueFilter === 'all' && (
              <button className="button button-primary" onClick={openCreateForm} type="button">
                Add your first renewal
              </button>
            )}
          </div>
        ) : (
          <div className="renewal-list">
            {filteredRenewals.map((renewal) => (
              <RenewalCard
                deleting={deletingId === renewal._id}
                key={renewal._id}
                onDelete={deleteRenewal}
                onEdit={openEditForm}
                renewal={renewal}
              />
            ))}
          </div>
        )}
      </section>

      <footer className="app-footer">Your dates, in one place. You’ve got this.</footer>

      {formOpen && (
        <RenewalForm
          error={formError}
          initialValue={editingRenewal}
          onCancel={() => setFormOpen(false)}
          onSubmit={saveRenewal}
          saving={saving}
        />
      )}
    </main>
  )
}

function App() {
  const [session, setSession] = useState(readSession)

  function handleAuthenticated(result) {
    const nextSession = { token: result.token, user: result.user }
    localStorage.setItem('renewal-token', nextSession.token)
    localStorage.setItem('renewal-user', JSON.stringify(nextSession.user))
    setSession(nextSession)
  }

  function handleLogout() {
    localStorage.removeItem('renewal-token')
    localStorage.removeItem('renewal-user')
    setSession(null)
  }

  return session
    ? <Dashboard key={session.token} onLogout={handleLogout} session={session} />
    : <AuthScreen onAuthenticated={handleAuthenticated} />
}

export default App
