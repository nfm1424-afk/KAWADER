import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import Controls from '../components/Controls'
import { LogoMark, BRAND } from '../components/Logo'

// Sign-in page.
export default function Login() {
  const { session, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (session) return <Navigate to="/" replace />

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(email, password)
      navigate('/')
    } catch (err) {
      setError(err.status === 401 ? 'Invalid email or password. Please try again.' : err.message)
      setBusy(false)
    }
  }

  return (
    <div className="k-login">
      <Controls float />
      <div className="login-card">
        <div className="login-logo">
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}><LogoMark size={64} radius={16} /></div>
          <h1>{BRAND}</h1>
          <p>AI Recruitment Platform — Sign In</p>
        </div>

        {error && <div className="error-list"><i className="fas fa-exclamation-circle me-1" />{error}</div>}

        <form onSubmit={submit}>
          <div className="mb-3">
            <label htmlFor="id_email" className="form-label">Email</label>
            <input type="email" id="id_email" className="form-control" placeholder="Enter email" autoFocus required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="mb-4">
            <label htmlFor="id_password" className="form-label">Password</label>
            <input type="password" id="id_password" className="form-control" placeholder="Enter password" required value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary btn-login" disabled={busy}>
            <i className="fas fa-sign-in-alt me-2" />{busy ? 'Signing in…' : 'Sign In'}
          </button>
        </form>

        <div className="admin-hint">
          New here? <a href="/register">Create an account</a> or <a href="/browse">browse open jobs</a>.
        </div>
      </div>
    </div>
  )
}
