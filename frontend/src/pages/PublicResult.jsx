import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { t } from '../i18n'
import useLoad from '../components/useLoad'

const scoreHex = (s) => (s >= 60 ? '#10b981' : s >= 40 ? '#f59e0b' : '#ef4444')
const f = (x, d = 1) => Number(x ?? 0).toFixed(d)

function Bar({ label, value, gradient }) {
  return (
    <div className="score-bar-row">
      <span className="score-bar-label">{label}</span>
      <div className="score-bar-track"><div className="score-bar-fill" style={{ width: `${Math.round(value)}%`, background: gradient }} /></div>
      <span className="score-bar-val">{f(value)}%</span>
    </div>
  )
}

// The applicant's own result page.
export default function PublicResult() {
  const { token } = useParams()
  const [params] = useSearchParams()
  const jobId = params.get('job')
  const { data: r, error } = useLoad(() => api.result(token, jobId), [token, jobId])

  if (error) return <div className="result-wrapper"><div className="alert alert-danger">{error}</div><Link to="/browse" className="btn-primary-custom"><i className="fas fa-search" />Browse Jobs</Link></div>
  if (!r) return null
  const s = r.match_score
  const rec = r.recommendation
  return (
    <div className="result-wrapper">
      <Link to="/browse" style={{ display: 'inline-flex', alignItems: 'center', gap: 7, color: '#64748b', fontSize: 13, textDecoration: 'none', marginBottom: 20 }}>
        <i className="fas fa-arrow-left" />Browse More Jobs
      </Link>

      <div className="score-hero">
        <div className="score-job-label"><i className="fas fa-briefcase me-1" />Applied for</div>
        <div className="score-job-title">{r.job.title}</div>
        <div className="score-circle-wrap">
          <div className="score-circle">
            <div className="score-circle-bg" style={{ background: `conic-gradient(${scoreHex(s)} ${Math.round(s)}%, #0f172a 0)`, boxShadow: '0 0 0 10px #1e293b inset' }} />
            <span className="score-number">{f(s)}</span>
            <span className="score-pct">% Match</span>
          </div>
        </div>
        {rec === 'hire' && <span className="rec-badge rec-hire"><i className="fas fa-check-circle" />HIRE — Strong Match</span>}
        {rec === 'interview' && <span className="rec-badge rec-interview"><i className="fas fa-calendar-check" />INTERVIEW — Good Match</span>}
        {rec === 'reject' && <span className="rec-badge rec-reject"><i className="fas fa-times-circle" />REVIEW — Weak Match</span>}
        {r.name && <div className="applicant-name"><i className="fas fa-user me-2" style={{ color: '#6366f1' }} />{r.name}</div>}
        <div className="confidence-row" style={{ maxWidth: 280, margin: '14px auto 0' }}>
          <span>AI Confidence</span>
          <div className="confidence-bar"><div className="confidence-fill" style={{ width: `${Math.round(r.ai_confidence)}%` }} /></div>
          <span>{f(r.ai_confidence)}%</span>
        </div>
      </div>

      <div className="res-card">
        <div className="res-card-title"><i className="fas fa-chart-bar" style={{ color: '#6366f1' }} />AI Score Breakdown</div>
        <Bar label="Semantic Match" value={r.semantic_score} gradient="linear-gradient(90deg,#6366f1,#818cf8)" />
        <Bar label="Skills Match" value={r.skills_score} gradient="linear-gradient(90deg,#10b981,#6ee7b7)" />
        <Bar label="GPA Score" value={r.gpa_score} gradient="linear-gradient(90deg,#f59e0b,#fcd34d)" />
        <Bar label="Experience" value={r.experience_score} gradient="linear-gradient(90deg,#3b82f6,#93c5fd)" />
        {r.gpa != null && (
          <div style={{ marginTop: 14, fontSize: 12, color: '#475569' }}>
            Detected GPA: <strong style={{ color: '#94a3b8' }}>{r.gpa}</strong>
            {r.experience_years != null && <>&nbsp;&nbsp; {t('Experience')}: <strong style={{ color: '#94a3b8' }}>{r.experience_years} {t('years')}</strong></>}
          </div>
        )}
        <div style={{ marginTop: 14, fontSize: 12, color: '#475569' }}>The final score combines skills (40%) and semantic similarity (60%); GPA and experience are shown for information.</div>
      </div>

      <div className="row g-4">
        <div className="col-md-6">
          <div className="res-card" style={{ height: '100%' }}>
            <div className="res-card-title"><i className="fas fa-check-circle" style={{ color: '#10b981' }} />Matched Skills ({r.matched_skills.length})</div>
            <div className="skill-tags">
              {r.matched_skills.length ? r.matched_skills.map((k) => <span key={k} className="skill-tag skill-tag--matched"><i className="fas fa-check" />{k}</span>) : <span className="skill-tag--none">No skills matched</span>}
            </div>
          </div>
        </div>
        <div className="col-md-6">
          <div className="res-card" style={{ height: '100%' }}>
            <div className="res-card-title"><i className="fas fa-times-circle" style={{ color: '#ef4444' }} />Missing Skills ({r.missing_skills.length})</div>
            <div className="skill-tags">
              {r.missing_skills.length ? r.missing_skills.map((k) => <span key={k} className="skill-tag skill-tag--missing"><i className="fas fa-times" />{k}</span>) : <span className="skill-tag--none">No missing skills detected</span>}
            </div>
            {r.suggestions?.length > 0 && (
              <div className="mt-3" style={{ fontSize: 13 }}>
                <span style={{ color: '#475569' }}>Suggested courses: </span>
                {r.suggestions.map((c) => <a key={c.skill} href={c.url} target="_blank" rel="noopener noreferrer" style={{ color: '#818cf8', marginInlineEnd: 10 }}>{c.skill}</a>)}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="res-card mt-4">
        <div className="res-card-title"><i className="fas fa-info-circle" style={{ color: '#6366f1' }} />What This Means</div>
        {rec === 'hire' && <p style={{ fontSize: 14, color: '#94a3b8', margin: 0, lineHeight: 1.7 }}>Your CV is a <strong style={{ color: '#10b981' }}>strong match</strong> for this position. Your skills, experience, and qualifications align well with the job requirements. The company can now review your application.</p>}
        {rec === 'interview' && <p style={{ fontSize: 14, color: '#94a3b8', margin: 0, lineHeight: 1.7 }}>Your CV is a <strong style={{ color: '#f59e0b' }}>good match</strong> for this position. You meet many of the requirements. Consider strengthening the missing skills listed above to improve your profile. The company will review your application.</p>}
        {rec === 'reject' && <p style={{ fontSize: 14, color: '#94a3b8', margin: 0, lineHeight: 1.7 }}>Your CV shows <strong style={{ color: '#ef4444' }}>limited overlap</strong> with this job's requirements. Consider upskilling in the areas listed under "Missing Skills" before reapplying. You may also want to browse other open positions that better match your profile.</p>}
      </div>

      <div className="result-actions">
        <Link to="/browse" className="btn-primary-custom"><i className="fas fa-search" />Browse More Jobs</Link>
        <Link to={`/browse/${r.job.job_id}/apply`} className="btn-outline-custom"><i className="fas fa-redo" />Re-apply to This Job</Link>
      </div>
    </div>
  )
}
