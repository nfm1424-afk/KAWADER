import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import Controls from './Controls'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../auth'
import { useTheme } from '../theme'
import { LogoMark, BRAND } from './Logo'

// ---- flash messages + breadcrumb ----------------------------------
const Ctx = createContext(null)
export const useShell = () => useContext(Ctx)

export function ShellProvider({ children }) {
  const [messages, setMessages] = useState([])
  const [crumbs, setCrumbs] = useState([])
  const flash = useCallback((type, text) => {
    const id = Math.random()
    setMessages((m) => [...m, { id, type, text }])
    setTimeout(() => setMessages((m) => m.filter((x) => x.id !== id)), 6000)
  }, [])
  return <Ctx.Provider value={{ messages, flash, crumbs, setCrumbs, dismiss: (id) => setMessages((m) => m.filter((x) => x.id !== id)) }}>{children}</Ctx.Provider>
}

// Pages declare their breadcrumb: useCrumbs([{ label: 'Jobs', to: '/jobs' }, { label: 'New' }])
export function useCrumbs(list) {
  const { setCrumbs } = useShell()
  const key = JSON.stringify(list)
  useEffect(() => { setCrumbs(list); return () => setCrumbs([]) }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
}

function Messages() {
  const { messages, dismiss } = useShell()
  if (!messages.length) return null
  return (
    <div className="messages-container">
      {messages.map((m) => (
        <div key={m.id} className={`alert alert-${m.type} alert-dismissible fade show custom-alert`} role="alert">
          <i className={`fas ${m.type === 'success' ? 'fa-check-circle' : m.type === 'danger' ? 'fa-exclamation-circle' : 'fa-info-circle'} me-2`} />
          {m.text}
          <button type="button" className="btn-close" onClick={() => dismiss(m.id)} />
        </div>
      ))}
    </div>
  )
}

// ---- signed-in layout: sidebar + topbar -------------------------------------
export function AppLayout({ children }) {
  const { session, profile, logout } = useAuth()
  const { theme, toggle } = useTheme()
  const { crumbs } = useShell()
  const { pathname } = useLocation()
  const [open, setOpen] = useState(false)
  useEffect(() => { setOpen(false) }, [pathname])
  useEffect(() => { document.body.style.overflow = open ? 'hidden' : '' }, [open])

  const admin = session.role === 'admin'
  const name = profile?.email || ''
  const company = profile?.company_name || (admin ? 'Administrator' : 'Company')
  const link = (to, icon, label, extra = null, end = false) => (
    <li className="sidebar-item">
      <NavLink to={to} end={end} className={({ isActive }) => `sidebar-link ${isActive ? 'active' : ''}`}>
        <i className={`fas ${icon} sidebar-icon`} /><span>{label}</span>{extra}
      </NavLink>
    </li>
  )

  return (
    <>
      <nav className={`sidebar ${open ? 'open' : ''}`} id="sidebar">
        <div className="sidebar-header">
          <Link to="/" className="sidebar-logo">
            <LogoMark size={40} />
            <div className="logo-text">
              <span className="logo-name">{BRAND}</span>
              <span className="logo-sub">Recruitment Platform</span>
            </div>
          </Link>
          <button className="sidebar-toggle d-lg-none" onClick={() => setOpen(false)}><i className="fas fa-times" /></button>
        </div>

        <div className="company-badge">
          <div className="company-badge-icon">{company.slice(0, 1).toUpperCase()}</div>
          <div className="company-badge-info">
            <div className="company-badge-name">{company.length > 22 ? `${company.slice(0, 21)}…` : company}</div>
            <div className="company-badge-industry">{profile?.industry || (admin ? 'Admin' : 'Company')}</div>
          </div>
        </div>

        <div className="sidebar-section-label">Main Menu</div>
        <ul className="sidebar-nav">
          {admin ? link('/admin', 'fa-gear', 'Admin Panel') : (
            <>
              {link('/dashboard', 'fa-chart-pie', 'Dashboard')}
              {link('/jobs', 'fa-briefcase', 'My Jobs')}
              {link('/candidates', 'fa-users', 'Candidates', null, true)}
              {link('/candidates/upload', 'fa-file-arrow-up', 'Upload CV')}
              {link('/candidates/compare', 'fa-columns', 'Compare', <span className="sidebar-new-tag">AI</span>)}
            </>
          )}
        </ul>

        {!admin && (
          <>
            <div className="sidebar-section-label mt-3">Actions</div>
            <ul className="sidebar-nav">
              {link('/jobs/new', 'fa-plus-circle', 'Add Job')}
              {link('/candidates/upload', 'fa-upload', 'Upload CV')}
            </ul>
          </>
        )}

        <div className="sidebar-footer">
          <div className="user-info-row">
            <div className="user-avatar-sm"><i className="fas fa-user" /></div>
            <div className="user-info-text">
              <div className="user-info-name">{name.length > 18 ? `${name.slice(0, 17)}…` : name}</div>
              <div className="user-info-role">{admin ? 'Admin' : 'Company'}</div>
            </div>
            <button type="button" className="logout-btn ms-auto" title="Sign out" onClick={logout}><i className="fas fa-sign-out-alt" /></button>
          </div>
          <button className="theme-toggle-btn" onClick={toggle} title="Toggle theme">
            <i className={`fas ${theme === 'dark' ? 'fa-moon' : 'fa-sun'}`} />
            <span>{theme === 'dark' ? 'Dark Mode' : 'Light Mode'}</span>
          </button>
        </div>
      </nav>
      <div className={`sidebar-backdrop d-lg-none ${open ? 'show' : ''}`} onClick={() => setOpen(false)} />

      <div className="main-wrapper">
        <header className="topbar">
          <div className="topbar-left">
            <button className="topbar-menu-btn d-lg-none" onClick={() => setOpen(true)}><i className="fas fa-bars" /></button>
            <nav aria-label="breadcrumb" className="d-none d-md-block">
              <ol className="breadcrumb mb-0">
                <li className="breadcrumb-item"><Link to={admin ? '/admin' : '/dashboard'}>Home</Link></li>
                {crumbs.map((c, i) => (
                  <li key={i} className={`breadcrumb-item ${c.to ? '' : 'active'}`}>{c.to ? <Link to={c.to}>{c.label}</Link> : c.label}</li>
                ))}
              </ol>
            </nav>
          </div>
          <div className="topbar-right">
            <Controls />
          {!admin && (
            <>
              <Link to="/jobs/new" className="btn btn-ghost btn-sm d-none d-md-inline-flex"><i className="fas fa-plus me-1" />Add Job</Link>
              <Link to="/candidates/upload" className="btn btn-primary btn-sm upload-btn"><i className="fas fa-upload me-1" />Upload CV</Link>
              <div className="topbar-avatar" title={name}>{name.slice(0, 1).toUpperCase() || <i className="fas fa-user" />}</div>
            </>
          )}
          </div>
        </header>
        <main className="page-content">
          <Messages />
          {children}
        </main>
      </div>
    </>
  )
}

// ---- public layout: top bar + footer ----------------------------------
export function PublicLayout({ children }) {
  const { session, logout } = useAuth()
  const { pathname } = useLocation()
  return (
    <div className="k-pub">
      <nav className="pub-nav">
        <Link to="/" className="pub-nav-logo">
          <LogoMark size={34} radius={9} />
          <span className="pub-nav-logo-name">{BRAND}</span>
        </Link>
        <div className="pub-nav-links">
          <Controls />
          <Link to="/browse" className={`pub-nav-login ${pathname.startsWith('/browse') ? 'active' : ''}`}><i className="fas fa-search me-1" />Browse Jobs</Link>
          {session ? (
            <>
              {session.role !== 'candidate' && <Link to={session.role === 'admin' ? '/admin' : '/dashboard'} className="pub-nav-login">Dashboard</Link>}
              <a href="#logout" className="pub-nav-browse" onClick={(e) => { e.preventDefault(); logout() }}><i className="fas fa-sign-out-alt me-1" />Sign Out</a>
            </>
          ) : (
            <Link to="/login" className="pub-nav-browse"><i className="fas fa-sign-in-alt me-1" />Company Login</Link>
          )}
        </div>
      </nav>
      <div className="pub-content"><div className="pub-flash"><PublicMessages /></div>{children}</div>
      <footer className="pub-footer">
        <div className="pub-footer-logo"><LogoMark size={22} radius={5} />{BRAND}</div>
        <span className="pub-footer-copy">© 2026 Kawader AI · AI-Powered Recruitment Platform</span>
        <Link to="/" className="pub-footer-link">Home</Link>
      </footer>
    </div>
  )
}

function PublicMessages() {
  const { messages, dismiss } = useShell()
  if (!messages.length) return null
  return (
    <div className="container mt-3">
      {messages.map((m) => (
        <div key={m.id} className={`alert alert-${m.type} alert-dismissible fade show`} role="alert">
          {m.text}<button type="button" className="btn-close" onClick={() => dismiss(m.id)} />
        </div>
      ))}
    </div>
  )
}
