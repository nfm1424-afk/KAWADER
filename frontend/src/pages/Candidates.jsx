import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../api'
import { t } from '../i18n'
import useLoad from '../components/useLoad'
import { useCrumbs, useShell } from '../components/Layouts'
import { initial, title, scoreColor, fmtDate } from '../util'

// Candidate list: filters, table, multi-select + floating compare bar.
export default function Candidates() {
  useCrumbs([{ label: 'Candidates' }])
  const navigate = useNavigate()
  const { flash } = useShell()
  const [reload, setReload] = useState(0)
  const [filters, setFilters] = useState({ q: '', recommendation: '', job: '' })
  const [applied, setApplied] = useState(filters)
  const [selected, setSelected] = useState(new Map()) // key -> name
  const { data: jobs } = useLoad(api.myJobs, [])
  const { data: rows, error, loading } = useLoad(() => api.candidates(applied), [applied, reload])

  const toggle = (c) => {
    const next = new Map(selected)
    if (next.has(c.key)) next.delete(c.key)
    else if (next.size < 5) next.set(c.key, c.name || 'Unknown')
    setSelected(next)
  }
  const allChecked = rows?.length > 0 && rows.slice(0, 5).every((c) => selected.has(c.key))
  const selectAll = (checked) => setSelected(checked ? new Map(rows.slice(0, 5).map((c) => [c.key, c.name || 'Unknown'])) : new Map())
  const goCompare = () => selected.size >= 2 && navigate(`/candidates/compare?ids=${[...selected.keys()].join(',')}`)
  const remove = async (c) => {
    if (!window.confirm(`${t('Delete')} ${c.name || t('this candidate')}?`)) return
    try { await api.deleteCandidate(c.cv_id); flash('success', 'Candidate deleted.'); setReload((n) => n + 1) } catch (e) { flash('danger', e.message) }
  }
  const filtered = useMemo(() => Boolean(applied.q || applied.recommendation || applied.job), [applied])

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">All Candidates</h1>
          <p className="page-subtitle">AI-ranked applicants — select 2–5 to compare side-by-side</p>
        </div>
        <div className="page-actions">
          {selected.size >= 2 && (
            <button className="btn btn-compare" onClick={goCompare}><i className="fas fa-columns me-2" />Compare <span className="compare-count-badge">{selected.size}</span></button>
          )}
          <Link to="/candidates/upload" className="btn btn-primary"><i className="fas fa-upload me-2" />Upload CV</Link>
        </div>
      </div>

      <div className="filter-bar mb-4">
        <form className="row g-2 align-items-end" onSubmit={(e) => { e.preventDefault(); setApplied(filters) }}>
          <div className="col-md-4">
            <div className="input-group">
              <span className="input-group-text search-icon"><i className="fas fa-search" /></span>
              <input type="text" value={filters.q} onChange={(e) => setFilters({ ...filters, q: e.target.value })} className="form-control search-input" placeholder="Search by name, email, job..." />
            </div>
          </div>
          <div className="col-md-3">
            <select className="form-select filter-select" value={filters.recommendation} onChange={(e) => setFilters({ ...filters, recommendation: e.target.value })}>
              <option value="">All Recommendations</option>
              <option value="hire">✓ Hire</option>
              <option value="interview">✦ Interview</option>
              <option value="reject">✕ Reject</option>
            </select>
          </div>
          <div className="col-md-3">
            <select className="form-select filter-select" value={filters.job} onChange={(e) => setFilters({ ...filters, job: e.target.value })}>
              <option value="">All Jobs</option>
              {jobs?.map((j) => <option key={j.job_id} value={j.job_id}>{j.title}</option>)}
            </select>
          </div>
          <div className="col-md-2 d-flex gap-2">
            <button type="submit" className="btn btn-primary flex-fill">Filter</button>
            <button type="button" className="btn btn-ghost" onClick={() => { const empty = { q: '', recommendation: '', job: '' }; setFilters(empty); setApplied(empty) }}>Clear</button>
          </div>
        </form>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {loading && <p className="text-muted">Loading…</p>}
      {rows?.length > 0 && (
        <>
          <div className="card-panel">
            <div className="card-panel__body p-0">
              <table className="table table-hover data-table mb-0">
                <thead>
                  <tr>
                    <th style={{ width: 40 }}><input type="checkbox" className="form-check-input" title="Select all" checked={allChecked} onChange={(e) => selectAll(e.target.checked)} /></th>
                    <th>Candidate</th><th>Job</th><th>AI Score</th><th>Skills</th><th>Confidence</th><th>Recommendation</th><th>Applied</th><th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((c) => (
                    <tr key={c.key} className={`animate-row candidate-row ${selected.has(c.key) ? 'row-selected' : ''}`}>
                      <td><input type="checkbox" className="form-check-input cand-check" checked={selected.has(c.key)} onChange={() => toggle(c)} /></td>
                      <td>
                        <div className="candidate-cell">
                          <div className="candidate-avatar">{initial(c.name)}</div>
                          <div>
                            <Link to={`/candidates/${c.job_id}/${c.cv_id}`} className="candidate-name">{c.name || 'Unknown'}</Link>
                            <div className="candidate-email">{c.email || '—'}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="job-badge">{c.job_title.length > 22 ? `${c.job_title.slice(0, 21)}…` : c.job_title}</span></td>
                      <td>
                        <div className="score-cell">
                          <div className="score-bar-wrap"><div className={`score-bar score-bar--${scoreColor(c.match_score)}`} style={{ width: `${c.match_score}%` }} /></div>
                          <span className={`score-value score-${scoreColor(c.match_score)}`}>{c.match_score}%</span>
                        </div>
                      </td>
                      <td><span className="skills-count"><i className="fas fa-code me-1" />{c.skills_count}</span></td>
                      <td>
                        <div className="d-flex align-items-center gap-2" style={{ minWidth: 80 }}>
                          <div className="confidence-bar-wrap flex-fill"><div className="confidence-bar" style={{ width: `${c.ai_confidence}%` }} /></div>
                          <span className="confidence-value">{Math.round(c.ai_confidence)}%</span>
                        </div>
                      </td>
                      <td><span className={`rec-badge rec-badge--${c.recommendation}`}>{title(c.recommendation)}</span></td>
                      <td className="text-muted small">{fmtDate(c.created_at)}</td>
                      <td>
                        <div className="d-flex gap-1">
                          <Link to={`/candidates/${c.job_id}/${c.cv_id}`} className="btn btn-ghost btn-xs" title="View Profile"><i className="fas fa-eye" /></Link>
                          {c.deletable && <button type="button" className="btn btn-ghost btn-xs text-danger" title="Delete" onClick={() => remove(c)}><i className="fas fa-trash" /></button>}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {selected.size > 0 && (
            <div className="compare-float-bar">
              <div className="compare-float-inner">
                <div className="compare-float-chips">
                  {[...selected].map(([key, name]) => (
                    <div className="compare-chip" key={key}>
                      <span className="compare-chip-avatar">{initial(name)}</span>{name.length > 12 ? `${name.slice(0, 12)}…` : name}
                      <button type="button" className="compare-chip-remove" onClick={() => { const n = new Map(selected); n.delete(key); setSelected(n) }}><i className="fas fa-times" /></button>
                    </div>
                  ))}
                </div>
                <div className="compare-float-actions">
                  <span className="text-muted" style={{ fontSize: 12 }}>{selected.size}/5 selected</span>
                  <button className="btn btn-ghost btn-sm" onClick={() => setSelected(new Map())}><i className="fas fa-times me-1" />Clear</button>
                  <button className="btn btn-primary btn-sm" disabled={selected.size < 2} onClick={goCompare}><i className="fas fa-columns me-2" />Compare Now</button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
      {!loading && rows?.length === 0 && (
        <div className="empty-state-full">
          <i className="fas fa-users-slash" />
          <h3>No Candidates Found</h3>
          {filtered ? (
            <p>Try different filters or <a href="#clear" onClick={(e) => { e.preventDefault(); const empty = { q: '', recommendation: '', job: '' }; setFilters(empty); setApplied(empty) }}>clear all filters</a>.</p>
          ) : (
            <><p>Start by uploading a candidate CV.</p><Link to="/candidates/upload" className="btn btn-primary mt-3"><i className="fas fa-upload me-2" />Upload CV</Link></>
          )}
        </div>
      )}
    </>
  )
}
