import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { t } from '../i18n'
import useLoad from '../components/useLoad'
import ChartCanvas from '../components/ChartCanvas'
import { useCrumbs, useShell } from '../components/Layouts'
import { initial, title, scoreHex, fmtDate, num, REC_ICON } from '../util'

function Breakdown({ icon, label, weight, value, tone }) {
  return (
    <div className="score-breakdown-item">
      <div className="score-breakdown-header">
        <span className="score-breakdown-label"><i className={`fas ${icon} me-2`} />{label}</span>
        <span className="score-breakdown-weight text-muted">{weight}</span>
        <span className="score-breakdown-value">{num(value)}%</span>
      </div>
      <div className="progress score-progress"><div className={`progress-bar ${tone}`} style={{ width: `${value}%` }} /></div>
    </div>
  )
}
const tone = (v) => (v >= 60 ? 'bg-success' : v >= 40 ? 'bg-warning' : 'bg-danger')

// Explanation written by Claude (needs ANTHROPIC_API_KEY on the server).
function ExplainPanel({ jobId, candidateId }) {
  const [state, setState] = useState({ busy: false, text: '', error: '' })
  const ask = async (lang) => {
    setState({ busy: true, text: '', error: '' })
    try { setState({ busy: false, text: (await api.explain(jobId, candidateId, lang)).explanation, error: '' }) }
    catch (e) { setState({ busy: false, text: '', error: e.message }) }
  }
  return (
    <div className="card-panel mb-4">
      <div className="card-panel__header">
        <h3 className="card-panel__title"><i className="fas fa-wand-magic-sparkles me-2 text-primary" />Explain with Claude</h3>
        <div className="d-flex gap-2">
          <button className="btn btn-ghost btn-sm" disabled={state.busy} onClick={() => ask('en')}>English</button>
          <button className="btn btn-ghost btn-sm" disabled={state.busy} onClick={() => ask('ar')}>العربية</button>
        </div>
      </div>
      <div className="card-panel__body">
        {!state.busy && !state.text && !state.error && <p className="text-muted small mb-0">Ask Claude for a short explanation of this score. Only the anonymised CV text is sent — never the name, e-mail or phone.</p>}
        {state.busy && <p className="text-muted small mb-0"><i className="fas fa-spinner fa-spin me-2" />Asking Claude…</p>}
        {state.error && <p className="text-danger small mb-0">{state.error}</p>}
        {state.text && <div style={{ whiteSpace: 'pre-wrap' }} dir="auto">{state.text}</div>}
      </div>
    </div>
  )
}

// Candidate profile: score breakdown, skills, CV text and download.
export default function CandidateDetail() {
  const { jobId, cvId } = useParams()
  const navigate = useNavigate()
  const { flash } = useShell()
  const [showText, setShowText] = useState(false)
  const { data: c, error } = useLoad(() => api.candidate(jobId, cvId), [jobId, cvId])
  useCrumbs([{ label: 'Candidates', to: '/candidates' }, { label: c?.name || '…' }])
  if (error) return <div className="alert alert-danger">{error}</div>
  if (!c) return <p className="text-muted">Loading…</p>

  const remove = async () => {
    if (!window.confirm(t('Delete this candidate?'))) return
    try { await api.deleteCandidate(c.cv_id); flash('success', 'Candidate deleted.'); navigate('/candidates') } catch (e) { flash('danger', e.message) }
  }
  const download = async () => {
    try {
      const url = URL.createObjectURL(await api.downloadCv(c.cv_id))
      Object.assign(document.createElement('a'), { href: url, download: c.file_name }).click()
      URL.revokeObjectURL(url)
    } catch (e) { flash('danger', e.message) }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">{c.name || 'Unknown'}</h1>
          <p className="page-subtitle">Applied for <Link to={`/jobs/${c.job_id}`}>{c.job_title}</Link> · {fmtDate(c.created_at, { month: 'short', day: '2-digit', year: 'numeric' })}</p>
        </div>
        <div className="page-actions">
          <span className={`rec-badge rec-badge--${c.recommendation} rec-badge--lg`}><i className={`fas ${REC_ICON[c.recommendation]} me-1`} />{title(c.recommendation)}</span>
          {c.deletable && <button type="button" className="btn btn-outline-danger btn-sm" onClick={remove}><i className="fas fa-trash me-1" />Delete</button>}
        </div>
      </div>

      <div className="row g-4">
        <div className="col-lg-4">
          <div className="card-panel mb-4">
            <div className="card-panel__body text-center py-4">
              <div className="candidate-avatar-lg">{initial(c.name)}</div>
              <h2 className="mt-3 mb-1 fw-bold">{c.name || 'Unknown'}</h2>
              <div className="text-muted mb-1">{c.email || 'Email not found'}</div>
              <div className="text-muted mb-3">{c.phone || 'Phone not found'}</div>
              <div className="score-ring-wrap">
                <svg className="score-ring" viewBox="0 0 120 120">
                  <circle cx="60" cy="60" r="52" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="10" />
                  <circle cx="60" cy="60" r="52" fill="none" stroke={scoreHex(c.match_score)} strokeWidth="10" strokeLinecap="round"
                    style={{ transform: 'rotate(-90deg)', transformOrigin: 'center', strokeDasharray: `${(c.match_score / 100) * 326.7} 326.7` }} />
                  <text x="60" y="55" textAnchor="middle" dominantBaseline="middle" fill="currentColor" fontSize="20" fontWeight="700">{Math.round(c.match_score)}%</text>
                  <text x="60" y="72" textAnchor="middle" dominantBaseline="middle" fill="#94a3b8" fontSize="8">AI Match</text>
                </svg>
              </div>
            </div>
          </div>

          <div className="card-panel mb-4">
            <div className="card-panel__header"><h3 className="card-panel__title">Profile Info</h3></div>
            <div className="card-panel__body">
              <div className="detail-row"><span className="detail-label"><i className="fas fa-briefcase me-2" />Job Applied</span><span className="detail-value">{c.job_title}</span></div>
              <div className="detail-row"><span className="detail-label"><i className="fas fa-graduation-cap me-2" />GPA</span><span className="detail-value">{c.gpa ?? 'Not found'}</span></div>
              <div className="detail-row"><span className="detail-label"><i className="fas fa-clock me-2" />Experience</span><span className="detail-value">{c.experience_years ? `${c.experience_years} ${t('years')}` : 'Not found'}</span></div>
              <div className="detail-row">
                <span className="detail-label"><i className="fas fa-brain me-2" />AI Confidence</span>
                <span className="detail-value">
                  <div className="d-flex align-items-center gap-2">
                    <div className="confidence-bar-wrap flex-fill"><div className="confidence-bar" style={{ width: `${c.ai_confidence}%` }} /></div>
                    <span className="confidence-value">{Math.round(c.ai_confidence)}%</span>
                  </div>
                </span>
              </div>
            </div>
          </div>

          <div className="card-panel">
            <div className="card-panel__body text-center">
              <i className="fas fa-file-pdf text-danger" style={{ fontSize: '2.5rem' }} />
              <p className="mt-2 mb-3 text-muted small">{c.file_name}</p>
              <button type="button" className="btn btn-outline-primary btn-sm w-100" onClick={download}><i className="fas fa-download me-2" />Download CV</button>
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="card-panel mb-4">
            <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-chart-bar me-2 text-primary" />AI Score Breakdown</h3></div>
            <div className="card-panel__body">
              <div className="score-breakdown">
                <Breakdown icon="fa-brain" label="Semantic Similarity" weight="60% of final score" value={c.semantic_score} tone="bg-primary" />
                <Breakdown icon="fa-code" label="Skills Match" weight="40% of final score" value={c.skills_score} tone={tone(c.skills_score)} />
                <Breakdown icon="fa-graduation-cap" label="GPA Score" weight="information only" value={c.gpa_score} tone={tone(c.gpa_score)} />
                <Breakdown icon="fa-clock" label="Experience Score" weight="information only" value={c.experience_score} tone={tone(c.experience_score)} />
              </div>
              <div className="mt-4">
                <ChartCanvas height={160} config={{
                  type: 'radar',
                  data: { labels: ['Semantic Similarity', 'Skills Match', 'GPA', 'Experience'], datasets: [{ label: 'Candidate Score', data: [c.semantic_score, c.skills_score, c.gpa_score, c.experience_score], backgroundColor: 'rgba(99,102,241,0.2)', borderColor: '#6366f1', pointBackgroundColor: '#6366f1', pointRadius: 5 }] },
                  options: { scales: { r: { min: 0, max: 100, ticks: { stepSize: 25, color: '#94a3b8', backdropColor: 'transparent' }, grid: { color: 'rgba(148,163,184,0.15)' }, pointLabels: { color: '#94a3b8', font: { size: 11 } } } }, plugins: { legend: { display: false } }, animation: { duration: 800 } },
                }} />
              </div>
            </div>
          </div>

          <ExplainPanel jobId={c.job_id} candidateId={c.candidate_id} />

          <div className="row g-4 mb-4">
            <div className="col-md-6">
              <div className="card-panel h-100">
                <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-check-circle me-2 text-success" />Matched Skills</h3><span className="badge bg-success">{c.matched_skills.length}</span></div>
                <div className="card-panel__body">
                  {c.matched_skills.length ? <div className="skills-cloud">{c.matched_skills.map((s) => <span key={s} className="skill-tag skill-tag--matched">{s}</span>)}</div> : <p className="text-muted small">No overlapping skills detected.</p>}
                </div>
              </div>
            </div>
            <div className="col-md-6">
              <div className="card-panel h-100">
                <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-times-circle me-2 text-danger" />Missing Skills</h3><span className="badge bg-danger">{c.missing_skills.length}</span></div>
                <div className="card-panel__body">
                  {c.missing_skills.length ? <div className="skills-cloud">{c.missing_skills.map((s) => <span key={s} className="skill-tag skill-tag--missing">{s}</span>)}</div> : <p className="text-muted small">All required skills are present!</p>}
                </div>
              </div>
            </div>
          </div>

          {c.skills.length > 0 && (
            <div className="card-panel mb-4">
              <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-tags me-2 text-info" />All Extracted Skills</h3><span className="badge bg-secondary">{c.skills.length}</span></div>
              <div className="card-panel__body"><div className="skills-cloud">{c.skills.map((s) => <span key={s} className="skill-tag skill-tag--neutral">{s}</span>)}</div></div>
            </div>
          )}

          {c.extracted_text && (
            <div className="card-panel">
              <div className="card-panel__header">
                <h3 className="card-panel__title"><i className="fas fa-file-lines me-2 text-muted" />Extracted CV Text</h3>
                <button className="btn btn-ghost btn-sm" onClick={() => setShowText(!showText)}>Toggle</button>
              </div>
              {showText && <div className="card-panel__body"><pre className="extracted-text">{c.extracted_text}</pre></div>}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
