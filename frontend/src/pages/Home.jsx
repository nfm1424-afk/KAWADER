import Controls from '../components/Controls'
import { Link } from 'react-router-dom'
import { LogoMark, BRAND } from '../components/Logo'

// Landing page (styles in styles/home.css, scoped to .k-home).
export default function Home() {
  return (
    <div className="k-home">
      <nav className="nav-home">
        <Link to="/" className="nav-logo">
          <LogoMark size={38} radius={10} />
          <span className="nav-logo-name">{BRAND}</span>
        </Link>
        <div className="nav-links">
          <Controls />
          <Link to="/login" className="nav-login"><i className="fas fa-sign-in-alt me-1" />Company Login</Link>
          <Link to="/register" className="nav-register"><i className="fas fa-building me-1" />Create Account</Link>
        </div>
      </nav>

      <section className="hero">
        <div className="hero-bg" />
        <div className="hero-grid" />
        <div className="hero-content">
          <div className="hero-badge"><div className="hero-badge-dot" />AI-Powered · Semantic Matching · Instant Rankings</div>
          <h1 className="hero-title">Hire Smarter<br />with <span className="grad">Artificial Intelligence</span></h1>
          <p className="hero-sub">
            Kawader AI automatically scores, ranks, and recommends candidates using deep semantic AI — so you spend time interviewing the right people, not reading hundreds of CVs.
          </p>
          <div className="hero-cta">
            <Link to="/browse" className="btn-hero-primary"><i className="fas fa-search" />Browse Jobs</Link>
            <Link to="/register" className="btn-hero-secondary"><i className="fas fa-building" />Company Register</Link>
            <Link to="/login" className="btn-hero-secondary"><i className="fas fa-sign-in-alt" />Company Login</Link>
          </div>
          <div className="hero-stats">
            <div className="hero-stat"><div className="hero-stat-val">152</div><div className="hero-stat-label">Skills in the AI Vocabulary</div></div>
            <div className="hero-stat-div" />
            <div className="hero-stat"><div className="hero-stat-val">~0.1s</div><div className="hero-stat-label">To Process One CV</div></div>
            <div className="hero-stat-div" />
            <div className="hero-stat"><div className="hero-stat-val">4</div><div className="hero-stat-label">AI Scoring Dimensions</div></div>
          </div>
        </div>
      </section>

      <section className="how-section">
        <div className="container text-center">
          <div className="section-label">How It Works</div>
          <h2 className="section-title">From CV to Hire in 3 Steps</h2>
          <p className="section-sub">No manual screening. No spreadsheets. Just AI-powered rankings in seconds.</p>
          <div className="steps">
            <div className="step">
              <div className="step-num">01</div>
              <div className="step-icon step-icon--purple"><i className="fas fa-briefcase" /></div>
              <h3>Post a Job</h3>
              <p>Describe the role, required skills, GPA, and experience. Kawader AI learns exactly what you need.</p>
            </div>
            <div className="step">
              <div className="step-num">02</div>
              <div className="step-icon step-icon--blue"><i className="fas fa-file-pdf" /></div>
              <h3>Upload CVs</h3>
              <p>Upload candidate CVs (PDF or DOCX) one by one, or let candidates apply. Our AI engine extracts all key information automatically.</p>
            </div>
            <div className="step">
              <div className="step-num">03</div>
              <div className="step-icon step-icon--green"><i className="fas fa-trophy" /></div>
              <h3>Get AI Rankings</h3>
              <p>Candidates are scored, ranked, and tagged as Hire / Interview / Reject — with full score breakdowns.</p>
            </div>
          </div>
        </div>
      </section>

      <section>
        <div className="container text-center">
          <div className="section-label">Platform Features</div>
          <h2 className="section-title">Everything You Need to Hire Better</h2>
          <p className="section-sub">Built for modern recruitment teams that want data-driven decisions.</p>
          <div className="features-grid">
            {[
              ['fi--indigo', 'fa-brain', 'Semantic AI Matching', 'Uses sentence-transformers to understand meaning, not just keywords — far beyond simple skill matching.'],
              ['fi--green', 'fa-file-lines', 'Automatic CV Extraction', 'Extracts name, email, phone, GPA, years of experience, and 150+ skills from any PDF or DOCX CV automatically.'],
              ['fi--purple', 'fa-chart-radar', 'Multi-Dimension Scoring', 'Scores each candidate across Semantic Similarity, Skills Match, GPA, and Experience — the final AI score combines skills and meaning.'],
              ['fi--blue', 'fa-columns', 'Side-by-Side Comparison', 'Select 2–5 candidates and compare them head-to-head with radar charts, bar charts, and skill tables.'],
              ['fi--orange', 'fa-chart-pie', 'Analytics Dashboard', 'Track recommendations, applications per day, and candidates per job with live Chart.js visualizations.'],
              ['fi--red', 'fa-shield-halved', 'Private to Your Company', "CVs you upload or receive through your application link are visible only to your company."],
            ].map(([tone, icon, h, p]) => (
              <div className="feature-card" key={h}>
                <div className={`feature-icon ${tone}`}><i className={`fas ${icon}`} /></div>
                <h4>{h}</h4>
                <p>{p}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="audience-section">
        <div className="container text-center">
          <div className="section-label">Who It's For</div>
          <h2 className="section-title">Built for Both Sides of Hiring</h2>
          <p className="section-sub mb-5">Kawader AI serves companies managing recruitment pipelines and supports candidates applying for positions.</p>
          <div className="audience-grid">
            <div className="audience-card audience-card--company">
              <div style={{ fontSize: '2.5rem', marginBottom: 16 }}>🏢</div>
              <h3>For Companies</h3>
              <p>Post jobs, upload candidate CVs, and let AI do the heavy lifting. Get ranked candidate lists instantly.</p>
              <ul className="audience-list">
                <li>Private CVs — your data stays in your account</li>
                <li>AI-ranked candidates for every job posting</li>
                <li>Analytics and comparison tools</li>
                <li>Hire / Interview / Reject recommendations</li>
                <li>Searchable, filterable candidate database</li>
              </ul>
              <Link to="/register" className="btn-company"><i className="fas fa-building" />Create Company Account</Link>
              <Link to="/login" className="btn-company-outline"><i className="fas fa-sign-in-alt" />Log In</Link>
            </div>
            <div className="audience-card audience-card--candidate">
              <div style={{ fontSize: '2.5rem', marginBottom: 16 }}>👤</div>
              <h3>For Candidates</h3>
              <p>Submit your CV to companies using Kawader AI. Your information is processed securely and matched against the role requirements.</p>
              <ul className="audience-list">
                <li>Fast, fair AI-based evaluation</li>
                <li>Skills automatically extracted from your CV</li>
                <li>Matched against real job requirements</li>
                <li>PDF or DOCX CV submission — no account needed</li>
                <li>See matched and missing skills with course links</li>
              </ul>
              <div style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)', borderRadius: 10, padding: '14px 18px', fontSize: 13, color: '#94a3b8', textAlign: 'left' }}>
                <i className="fas fa-info-circle text-success me-2" />
                Open positions are listed on the <Link to="/browse" style={{ color: '#818cf8' }}>Browse Jobs</Link> page — apply with your CV in one step.
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="cta-section">
        <div className="container">
          <h2 className="section-title">Ready to Transform Your Hiring?</h2>
          <p>Join companies using AI to build better teams, faster. Set up your account in under a minute — no credit card required.</p>
          <Link to="/register" className="btn-hero-primary" style={{ display: 'inline-flex' }}><i className="fas fa-rocket" />Get Started Free</Link>
        </div>
      </section>

      <footer>
        <div className="footer-logo"><LogoMark size={28} radius={7} />{BRAND}</div>
        <span className="footer-copy">© 2026 Kawader AI · AI-Powered Recruitment Platform</span>
        <div className="footer-links">
          <Link to="/login">Login</Link>
          <Link to="/register">Register</Link>
        </div>
      </footer>
    </div>
  )
}
