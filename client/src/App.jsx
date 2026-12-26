import { useState } from 'react'
import './App.css'
import AuthScreen from './components/AuthScreen'
import Dashboard from './components/Dashboard'
import { clearSession, readSession, saveSession } from './services/api'

function App() {
  const [session, setSession] = useState(readSession)

  function handleAuthenticated(result) {
    const nextSession = { token: result.token, user: result.user }
    saveSession(nextSession)
    setSession(nextSession)
  }

  function handleLogout() {
    clearSession()
    setSession(null)
  }

  return session
    ? <Dashboard key={session.token} onLogout={handleLogout} session={session} />
    : <AuthScreen onAuthenticated={handleAuthenticated} />
}

export default App
