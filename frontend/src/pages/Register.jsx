import { useState } from 'react'
import Controls from '../components/Controls'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../auth'
import { LogoMark, BRAND } from '../components/Logo'

const INDUSTRIES = ['', 'Technology', 'Finance', 'Healthcare', 'Education', 'Engineering', 'Retail', 'Consulting', 'Other']

// Registration page (company or job-seeker account, e-mail login).
export default function Register() {
  const { session, register } = useAuth()
  const navigate = useNavigate()
  const [form, setForm] = useState({ company_name: '', industry: '', email: '', password: '', password2: '', role: 'employer' })
  const [errors, setErrors] = useState({})
  const [busy, setBusy] = useState(false)

  if (session) return <Navigate to="/" replace />
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    if (form.role === 'employer' && !form.company_name.trim()) errs.company_name = 'Company name is required.'
    if (form.password.length < 8) errs.password = 'Password must be at least 8 characters.'
    if (form.password !== form.password2) errs.password2 = 'Passwords do not match.'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    try {
      await register({ email: form.email, password: form.password, role: form.role, company_name: form.company_name, industry: form.industry })
      navigate('/')
    } catch (err) {
      setErrors({ form: err.message })
      setBusy(false)
    }
  }

  const err = (k) => errors[k] && <div className="invalid-feedback d-block">{errors[k]}</div>
  return (
    <div className="k-register">
      <Controls float />
      <div className="register-wrap">
        <Link to="/" className="register-back"><i className="fas fa-arrow-left" /> Back to Home</Link>
        <div className="register-card">
          <div className="register-logo">
            <LogoMark size={44} radius={12} />
            <div className="register-logo-text"><span className="name">{BRAND}</span><span className="sub">Create your account</span></div>
          </div>
          <h1 className="register-title">{form.role === 'employer' ? 'Set Up Your Company' : 'Create Your Profile'}</h1>
          <p className="register-sub">Start hiring smarter with AI-powered candidate matching.</p>

          {errors.form && <ul className="error-list"><li>{errors.form}</li></ul>}

          <form onSubmit={submit} noValidate>
            <div className="form-section-label"><i className="fas fa-user me-2" />Account Type</div>
            <div className="mb-3">
              <label className="form-label" htmlFor="role">I am a</label>
              <select id="role" className="form-select" value={form.role} onChange={set('role')}>
                <option value="employer">Employer</option>
                <option value="candidate">Job seeker</option>
              </select>
            </div>

            {form.role === 'employer' && (
              <>
                <div className="form-section-label"><i className="fas fa-building me-2" />Company Information</div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="company_name">Company Name *</label>
                  <div className="field-icon-wrap">
                    <i className="field-icon fas fa-building" />
                    <input id="company_name" className="form-control" placeholder="Acme Corp" value={form.company_name} onChange={set('company_name')} />
                  </div>
                  {err('company_name')}
                </div>
                <div className="mb-3">
                  <label className="form-label" htmlFor="industry">Industry</label>
                  <select id="industry" className="form-select" value={form.industry} onChange={set('industry')}>
                    {INDUSTRIES.map((i) => <option key={i} value={i}>{i || '— Select industry —'}</option>)}
                  </select>
                </div>
              </>
            )}

            <div className="form-section-label"><i className="fas fa-user me-2" />Account Credentials</div>
            <div className="mb-3">
              <label className="form-label" htmlFor="email">Email *</label>
              <div className="field-icon-wrap">
                <i className="field-icon fas fa-envelope" />
                <input id="email" type="email" className="form-control" placeholder="you@example.com" required value={form.email} onChange={set('email')} />
              </div>
            </div>
            <div className="row g-2">
              <div className="col-6">
                <label className="form-label" htmlFor="password">Password *</label>
                <div className="field-icon-wrap">
                  <i className="field-icon fas fa-lock" />
                  <input id="password" type="password" className="form-control" value={form.password} onChange={set('password')} />
                </div>
                {err('password')}
              </div>
              <div className="col-6">
                <label className="form-label" htmlFor="password2">Confirm *</label>
                <div className="field-icon-wrap">
                  <i className="field-icon fas fa-lock" />
                  <input id="password2" type="password" className="form-control" value={form.password2} onChange={set('password2')} />
                </div>
                {err('password2')}
              </div>
            </div>
            <p className="small mt-3" style={{ color: '#64748b' }}>By registering you consent to CV storage and analysis. Applicants' names and contact details are shown to employers and are removed before scoring.</p>

            <button type="submit" className="btn-register" disabled={busy}>
              <i className="fas fa-building me-2" />{busy ? 'Creating…' : form.role === 'employer' ? 'Create Company Account' : 'Create Account'}
            </button>
          </form>

          <p className="login-link">Already have an account? <Link to="/login">Sign in here</Link></p>
        </div>
      </div>
    </div>
  )
}
