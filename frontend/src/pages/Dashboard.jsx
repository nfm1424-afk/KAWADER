import { Link } from 'react-router-dom'
import { api } from '../api'
import useLoad from '../components/useLoad'
import ChartCanvas from '../components/ChartCanvas'
import { useCrumbs } from '../components/Layouts'
import { initial, title, scoreColor } from '../util'

function Stat({ tone, icon, value, label, sub, delay }) {
  return (
    <div className="col-6 col-lg-3">
      <div className={`stat-card stat-card--${tone} animate-in`} style={{ animationDelay: `${delay}s` }}>
        <div className="stat-card__icon"><i className={`fas ${icon}`} /></div>
        <div className="stat-card__body">
          <div className="stat-card__value">{value}</div>
          <div className="stat-card__label">{label}</div>
          <div className="stat-card__sub">{sub}</div>
        </div>
        <div className="stat-card__bg-icon"><i className={`fas ${icon}`} /></div>
      </div>
    </div>
  )
}

const axis = { beginAtZero: true, ticks: { stepSize: 1, color: '#94a3b8' }, grid: { color: 'rgba(148,163,184,0.1)' } }

// Company dashboard: totals, charts and recent / top candidates.
export default function Dashboard() {
  useCrumbs([{ label: 'Dashboard' }])
  const { data: d, error, loading } = useLoad(api.overview)
  if (error) return <div className="alert alert-danger">{error}</div>
  if (loading || !d) return <p className="text-muted">Loading…</p>

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Dashboard <span className="badge-ai">AI-Powered</span></h1>
          <p className="page-subtitle">Recruitment overview and AI insights</p>
        </div>
        <div className="page-actions">
          <Link to="/jobs/new" className="btn btn-primary"><i className="fas fa-plus me-2" />Post New Job</Link>
          <Link to="/candidates/upload" className="btn btn-outline-primary"><i className="fas fa-upload me-2" />Upload CV</Link>
        </div>
      </div>

      <div className="row g-4 mb-4">
        <Stat tone="blue" icon="fa-briefcase" value={d.total_jobs} label="Total Jobs" sub={`${d.active_jobs} active`} delay={0} />
        <Stat tone="purple" icon="fa-users" value={d.total_candidates} label="Candidates" sub="All applications" delay={0.08} />
        <Stat tone="green" icon="fa-check-circle" value={d.hired} label="Hire Ready" sub={`${d.interview} for interview`} delay={0.16} />
        <Stat tone="orange" icon="fa-brain" value={`${d.avg_score}%`} label="Avg AI Score" sub="Skills + semantic match" delay={0.24} />
      </div>

      <div className="row g-4 mb-4">
        <div className="col-lg-5">
          <div className="card-panel">
            <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-pie-chart me-2 text-primary" />Recommendations</h3></div>
            <div className="card-panel__body chart-container-sm">
              <ChartCanvas config={{
                type: 'doughnut',
                data: { labels: ['Hire', 'Interview', 'Reject'], datasets: [{ data: [d.hired, d.interview, d.rejected], backgroundColor: ['#10b981', '#f59e0b', '#ef4444'], borderWidth: 0, hoverOffset: 8 }] },
                options: { cutout: '70%', plugins: { legend: { display: false } }, animation: { animateRotate: true, duration: 800 } },
              }} />
              <div className="chart-legend">
                <span className="legend-dot legend-dot--green" />Hire: {d.hired}
                <span className="legend-dot legend-dot--yellow ms-3" />Interview: {d.interview}
                <span className="legend-dot legend-dot--red ms-3" />Reject: {d.rejected}
              </div>
            </div>
          </div>
        </div>
        <div className="col-lg-7">
          <div className="card-panel">
            <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-chart-line me-2 text-primary" />Applications (Last 7 Days)</h3></div>
            <div className="card-panel__body">
              <ChartCanvas height={120} config={{
                type: 'line',
                data: { labels: d.daily.map((x) => x.label), datasets: [{ label: 'Applications', data: d.daily.map((x) => x.count), borderColor: '#6366f1', backgroundColor: 'rgba(99,102,241,0.12)', fill: true, tension: 0.4, pointBackgroundColor: '#6366f1', pointRadius: 4 }] },
                options: { scales: { y: axis, x: { ticks: { color: '#94a3b8' }, grid: { display: false } } }, plugins: { legend: { display: false } }, animation: { duration: 900 } },
              }} />
            </div>
          </div>
        </div>
      </div>

      <div className="row g-4 mb-4">
        <div className="col-lg-12">
          <div className="card-panel">
            <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-chart-bar me-2 text-primary" />Candidates per Job</h3></div>
            <div className="card-panel__body">
              <ChartCanvas height={90} config={{
                type: 'bar',
                data: { labels: d.per_job.map((x) => x.title), datasets: [{ label: 'Candidates', data: d.per_job.map((x) => x.count), backgroundColor: ['rgba(99,102,241,0.8)', 'rgba(16,185,129,0.8)', 'rgba(245,158,11,0.8)', 'rgba(239,68,68,0.8)', 'rgba(59,130,246,0.8)', 'rgba(168,85,247,0.8)'], borderRadius: 6, borderSkipped: false }] },
                options: { scales: { y: axis, x: { ticks: { color: '#94a3b8' }, grid: { display: false } } }, plugins: { legend: { display: false } }, animation: { duration: 900 } },
              }} />
            </div>
          </div>
        </div>
      </div>

      <div className="row g-4 mb-4">
        <div className="col-lg-6">
          <div className="card-panel">
            <div className="card-panel__header">
              <h3 className="card-panel__title"><i className="fas fa-trophy me-2 text-warning" />Top Candidates</h3>
              <Link to="/candidates" className="btn btn-sm btn-ghost">View All</Link>
            </div>
            <div className="card-panel__body p-0">
              {d.top_candidates.length ? (
                <table className="table table-hover data-table mb-0">
                  <thead><tr><th>#</th><th>Candidate</th><th>Job</th><th>Score</th><th>Status</th></tr></thead>
                  <tbody>
                    {d.top_candidates.map((c, i) => (
                      <tr className="animate-row" key={c.key}>
                        <td className="rank-badge">{i + 1}</td>
                        <td>
                          <div className="candidate-cell">
                            <div className="candidate-avatar">{initial(c.name)}</div>
                            <div>
                              <Link to={`/candidates/${c.job_id}/${c.cv_id}`} className="candidate-name">{c.name || 'Unknown'}</Link>
                              <div className="candidate-email">{c.email || '—'}</div>
                            </div>
                          </div>
                        </td>
                        <td><span className="job-badge">{c.job_title.length > 20 ? `${c.job_title.slice(0, 19)}…` : c.job_title}</span></td>
                        <td>
                          <div className="score-cell">
                            <div className="score-bar-wrap"><div className={`score-bar score-bar--${scoreColor(c.match_score)}`} style={{ width: `${c.match_score}%` }} /></div>
                            <span className={`score-value score-${scoreColor(c.match_score)}`}>{c.match_score}%</span>
                          </div>
                        </td>
                        <td><span className={`rec-badge rec-badge--${c.recommendation}`}>{title(c.recommendation)}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="empty-state py-5"><i className="fas fa-users-slash" /><p>No candidates yet. <Link to="/candidates/upload">Upload a CV</Link> to get started.</p></div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-6">
          <div className="card-panel">
            <div className="card-panel__header">
              <h3 className="card-panel__title"><i className="fas fa-clock me-2 text-info" />Recent Applications</h3>
              <Link to="/candidates/upload" className="btn btn-sm btn-primary">+ Upload</Link>
            </div>
            <div className="card-panel__body p-0">
              {d.recent.length ? (
                <ul className="recent-list">
                  {d.recent.map((c) => (
                    <li className="recent-item" key={c.key}>
                      <div className="recent-avatar">{initial(c.name)}</div>
                      <div className="recent-info">
                        <Link to={`/candidates/${c.job_id}/${c.cv_id}`} className="recent-name">{c.name || 'Unknown'}</Link>
                        <div className="recent-meta">{c.job_title} · {c.created_at ? new Date(c.created_at).toLocaleDateString() : ''}</div>
                      </div>
                      <span className={`rec-badge rec-badge--${c.recommendation} ms-auto`}>{title(c.recommendation)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty-state py-4"><i className="fas fa-inbox" /><p>No applications yet.</p></div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
