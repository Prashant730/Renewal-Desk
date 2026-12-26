import { useState } from 'react'
import { request } from '../services/api'
import Field from './Field'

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

export default AuthScreen
