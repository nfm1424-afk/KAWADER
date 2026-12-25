import { Link, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import { t } from '../i18n'
import useLoad from '../components/useLoad'
import ChartCanvas from '../components/ChartCanvas'
import { useCrumbs } from '../components/Layouts'
import { initial, title, num, scoreColor, COMPARE_COLORS, REC_ICON } from '../util'

const hbar = (names, colors, data, label) => ({
  type: 'bar',
  data: { labels: names, datasets: [{ label, data, backgroundColor: colors, borderRadius: 8, borderSkipped: false }] },
  options: {
    indexAxis: 'y',
    scales: { x: { min: 0, max: 100, ticks: { color: '#94a3b8', stepSize: 25 }, grid: { color: 'rgba(148,163,184,0.1)' } }, y: { ticks: { color: '#e2e8f0', font: { weight: '600' } }, grid: { display: false } } },
    plugins: { legend: { display: false } }, animation: { duration: 900 },
  },
})

function Meter({ label, value, color }) {
  return (
    <div className="meter-row">
      <span className="meter-label">{label}</span>
      <div className="meter-bar-wrap"><div className="meter-bar" style={{ width: `${value}%`, background: color }} /></div>
      <span className="meter-val" style={{ color }}>{Math.round(value)}%</span>
    </div>
  )
}

// Side-by-side comparison of 2-5 candidates.
export default function Compare() {
  useCrumbs([{ label: 'Candidates', to: '/candidates' }, { label: 'Compare' }])
  const [params] = useSearchParams()
  const ids = (params.get('ids') || '').split(',').filter(Boolean)
  const { data: all, error, loading } = useLoad(() => api.candidates({}), [])
  if (error) return <div className="alert alert-danger">{error}</div>
  if (loading || !all) return <p className="text-muted">Loading…</p>

  const picked = all.filter((c) => ids.includes(c.key)).sort((a, b) => b.match_score - a.match_score)
  if (picked.length < 2) {
    return (
      <div className="empty-state-full">
        <i className="fas fa-columns" /><h3>Select at least 2 candidates</h3>
        <p>Choose candidates on the <Link to="/candidates">Candidates</Link> page, then press Compare.</p>
      </div>
    )
  }
  const items = picked.map((c, i) => ({ c, color: COMPARE_COLORS[i % COMPARE_COLORS.length], rank: i + 1 }))
  const names = picked.map((c) => c.name || 'Unknown')
  const colors = items.map((x) => x.color)
  const reqSkills = [...new Set(picked.flatMap((c) => [...c.matched_skills, ...c.missing_skills]))].sort()
  const heads = (label) => items.map((x) => (
    <th key={x.c.key}><span style={{ color: x.color }}>{(x.c.name || 'Unknown').slice(0, 14)}</span>{x.rank === 1 && <span className="winner-tag">{label}</span>}</th>
  ))
  const cell = (fn) => items.map((x) => <td key={x.c.key}>{fn(x.c)}</td>)

  return (
    <div style={{ '--cmp-cols': picked.length }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">Candidate Comparison <span className="badge-ai">AI-Ranked</span></h1>
          <p className="page-subtitle">{t('Side-by-side analysis —')} {picked.length} {t('candidates ranked by AI match score')}</p>
        </div>
        <Link to="/candidates" className="btn btn-ghost"><i className="fas fa-arrow-left me-2" />Back to Candidates</Link>
      </div>

      <div className="compare-grid" style={{ gridTemplateColumns: `repeat(${picked.length}, 1fr)` }}>
        {items.map(({ c, color, rank }) => (
          <div className={`cmp-card rank-${rank}`} key={c.key}>
            <div className="cmp-accent-bar" style={{ background: `linear-gradient(90deg, ${color}, ${color}aa)` }} />
            <div className="cmp-rank">{rank}</div>
            <div className="cmp-body">
              <div className="cmp-avatar" style={{ background: `linear-gradient(135deg, ${color}, ${color}aa)` }}>{initial(c.name)}</div>
              <div className="cmp-name" title={c.name}>{c.name || 'Unknown'}</div>
              <div className="cmp-email">{c.email || '—'}</div>
              <div className="cmp-job-tag" title={c.job_title}>{c.job_title.slice(0, 28)}</div>
              <div className={`cmp-score-big score-${scoreColor(c.match_score)}`}>{num(c.match_score)}%</div>
              <div className="cmp-score-label">AI Match Score</div>
              <div className="mt-3">
                <span className={`rec-badge rec-badge--${c.recommendation} rec-badge--lg`}><i className={`fas ${REC_ICON[c.recommendation]} me-1`} />{title(c.recommendation)}</span>
              </div>
              <div className="cmp-meta">
                <div className="cmp-meta-item"><strong>{c.gpa ?? '—'}</strong>GPA</div>
                <div className="cmp-meta-item"><strong>{c.experience_years ? `${c.experience_years}${t('yr')}` : '—'}</strong>Exp.</div>
                <div className="cmp-meta-item"><strong>{c.skills_count}</strong>Skills</div>
              </div>
              <div className="mt-3">
                <Meter label="Semantic" value={c.semantic_score} color="#6366f1" />
                <Meter label="Skills" value={c.skills_score} color="#10b981" />
                <Meter label="GPA" value={c.gpa_score} color="#f59e0b" />
                <Meter label="Experience" value={c.experience_score} color="#3b82f6" />
              </div>
              <div className="mt-3"><Link to={`/candidates/${c.job_id}/${c.cv_id}`} className="btn btn-ghost btn-sm w-100"><i className="fas fa-eye me-1" />Full Profile</Link></div>
            </div>
          </div>
        ))}
      </div>

      <div className="cmp-charts-2col">
        <div className="card-panel">
          <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-chart-radar me-2 text-primary" />Radar — All Dimensions</h3></div>
          <div className="card-panel__body" style={{ height: 300, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ChartCanvas config={{
              type: 'radar',
              data: {
                labels: ['Semantic', 'Skills Match', 'GPA', 'Experience'],
                datasets: items.map((x) => ({ label: x.c.name || 'Unknown', data: [x.c.semantic_score, x.c.skills_score, x.c.gpa_score, x.c.experience_score], borderColor: x.color, backgroundColor: `${x.color}22`, pointBackgroundColor: x.color })),
              },
              options: {
                scales: { r: { min: 0, max: 100, ticks: { stepSize: 25, color: '#94a3b8', backdropColor: 'transparent', font: { size: 10 } }, grid: { color: 'rgba(148,163,184,0.12)' }, pointLabels: { color: '#94a3b8', font: { size: 12, weight: '600' } } } },
                plugins: { legend: { display: true, position: 'bottom', labels: { color: '#94a3b8', usePointStyle: true, font: { size: 11 } } } }, animation: { duration: 900 },
              },
            }} />
          </div>
        </div>
        <div className="card-panel">
          <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-trophy me-2 text-warning" />Overall AI Score Ranking</h3></div>
          <div className="card-panel__body" style={{ height: 300, display: 'flex', alignItems: 'center' }}>
            <ChartCanvas style={{ width: '100%' }} config={hbar(names, colors, picked.map((c) => c.match_score), 'AI Match %')} />
          </div>
        </div>
      </div>

      <div className="cmp-charts-4col">
        {[
          ['fa-brain text-primary', 'Semantic Similarity', '60% of final score', 'semantic_score'],
          ['fa-code text-success', 'Skills Match', '40% of final score', 'skills_score'],
          ['fa-graduation-cap text-warning', 'GPA Score', 'information only', 'gpa_score'],
          ['fa-clock text-info', 'Experience', 'information only', 'experience_score'],
        ].map(([icon, label, weight, key]) => (
          <div className="card-panel" key={key}>
            <div className="card-panel__header">
              <h3 className="card-panel__title"><i className={`fas ${icon} me-2`} />{label}</h3>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>{weight}</span>
            </div>
            <div className="card-panel__body"><ChartCanvas height={120} config={hbar(names, colors, picked.map((c) => c[key]), label)} /></div>
          </div>
        ))}
      </div>

      {reqSkills.length > 0 && (
        <div className="card-panel mb-4">
          <div className="card-panel__header">
            <h3 className="card-panel__title"><i className="fas fa-table me-2 text-info" />Skill-by-Skill Breakdown</h3>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>Required skills for applied positions</span>
          </div>
          <div className="card-panel__body p-0" style={{ overflowX: 'auto' }}>
            <table className="cmp-table">
              <thead><tr><th style={{ textAlign: 'left' }}>Skill</th>{heads('Top')}</tr></thead>
              <tbody>
                {reqSkills.map((skill) => {
                  const has = picked.map((c) => c.skills.includes(skill))
                  return (
                    <tr key={skill} className={has.every(Boolean) ? 'row-all-yes' : ''}>
                      <td>{skill}</td>
                      {has.map((h, i) => <td key={i}>{h ? <span className="skill-yes"><i className="fas fa-check-circle" /></span> : <span className="skill-no"><i className="fas fa-times-circle" /></span>}</td>)}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="card-panel mb-4">
        <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-list-check me-2" style={{ color: 'var(--accent)' }} />Full Scorecard</h3></div>
        <div className="card-panel__body p-0" style={{ overflowX: 'auto' }}>
          <table className="cmp-table">
            <thead><tr><th style={{ textAlign: 'left' }}>Metric</th>{heads('Best')}</tr></thead>
            <tbody>
              <tr><td><i className="fas fa-star text-warning me-2" />AI Match Score</td>{cell((c) => <b style={{ color: `var(--${scoreColor(c.match_score)})` }}>{num(c.match_score)}%</b>)}</tr>
              <tr><td><i className="fas fa-brain text-primary me-2" />Semantic Similarity</td>{cell((c) => `${num(c.semantic_score)}%`)}</tr>
              <tr><td><i className="fas fa-code text-success me-2" />Skills Match</td>{cell((c) => `${num(c.skills_score)}%`)}</tr>
              <tr><td><i className="fas fa-graduation-cap text-warning me-2" />GPA</td>{cell((c) => c.gpa ?? '—')}</tr>
              <tr><td><i className="fas fa-clock text-info me-2" />Experience</td>{cell((c) => (c.experience_years ? `${c.experience_years} ${t('yrs')}` : '—'))}</tr>
              <tr><td><i className="fas fa-tags me-2" />Total Skills</td>{cell((c) => c.skills_count)}</tr>
              <tr><td><i className="fas fa-check-double text-success me-2" />Matched Skills</td>{cell((c) => c.matched_skills.length)}</tr>
              <tr><td><i className="fas fa-brain me-2" style={{ color: '#8b5cf6' }} />AI Confidence</td>{cell((c) => `${Math.round(c.ai_confidence)}%`)}</tr>
              <tr><td><i className="fas fa-lightbulb text-warning me-2" />Recommendation</td>{cell((c) => <span className={`rec-badge rec-badge--${c.recommendation}`}>{title(c.recommendation)}</span>)}</tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
