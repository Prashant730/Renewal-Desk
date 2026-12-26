import { useEffect, useMemo, useState } from 'react'
import { request } from '../services/api'
import { RENEWAL_STATUSES, RENEWAL_TYPES } from '../utils/renewals'
import Field from './Field'
import RenewalCard from './RenewalCard'
import RenewalForm from './RenewalForm'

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

export default Dashboard
