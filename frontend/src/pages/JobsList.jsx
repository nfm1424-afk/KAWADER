import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api'
import { t } from '../i18n'
import useLoad from '../components/useLoad'
import { useCrumbs, useShell } from '../components/Layouts'

// The company's job postings.
export default function JobsList() {
  useCrumbs([{ label: 'Jobs' }])
  const { flash } = useShell()
  const [reload, setReload] = useState(0)
  const [q, setQ] = useState('')
  const { data, error, loading } = useLoad(api.myJobs, [reload])
  const needle = q.trim().toLowerCase()
  const jobs = (data || []).filter((j) => !needle || j.title.toLowerCase().includes(needle) || j.description.toLowerCase().includes(needle))

  const remove = async (job) => {
    if (!window.confirm(t('Delete this job and all its candidates?'))) return
    try {
      await api.deleteJob(job.job_id)
      flash('success', `Job "${job.title}" deleted.`)
      setReload((n) => n + 1)
    } catch (err) {
      flash('danger', err.message)
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Job Positions</h1>
          <p className="page-subtitle">Manage all job openings and requirements</p>
        </div>
        <Link to="/jobs/new" className="btn btn-primary"><i className="fas fa-plus me-2" />Post New Job</Link>
      </div>

      <div className="search-bar mb-4">
        <div className="input-group">
          <span className="input-group-text search-icon"><i className="fas fa-search" /></span>
          <input type="text" value={q} onChange={(e) => setQ(e.target.value)} className="form-control search-input" placeholder="Search jobs by title or requirements..." />
          {q && <button className="btn btn-ghost input-group-addon" onClick={() => setQ('')}>Clear</button>}
        </div>
      </div>

      {error && <div className="alert alert-danger">{error}</div>}
      {loading && <p className="text-muted">Loading…</p>}
      {jobs.length > 0 && (
        <div className="row g-4">
          {jobs.map((job) => (
            <div className="col-md-6 col-lg-4" key={job.job_id}>
              <div className="job-card animate-in">
                <div className="job-card__header">
                  <div className="job-icon"><i className="fas fa-briefcase" /></div>
                  <div className={`job-status ${job.is_active ? 'job-status--active' : 'job-status--inactive'}`}>{job.is_active ? 'Active' : 'Closed'}</div>
                </div>
                <h3 className="job-card__title">{job.title}</h3>
                <p className="job-card__desc">{job.description.length > 100 ? `${job.description.slice(0, 99)}…` : job.description}</p>
                <div className="job-card__meta">
                  <span className="meta-item"><i className="fas fa-graduation-cap" /> GPA {job.required_gpa || 'Any'}</span>
                  <span className="meta-item"><i className="fas fa-clock" /> {job.min_experience}yr exp</span>
                  {job.english_required && <span className="meta-item meta-item--english"><i className="fas fa-language" /> English</span>}
                </div>
                <div className="job-card__stats">
                  <div className="stat-pill stat-pill--blue"><i className="fas fa-users" /> {job.candidate_count} candidates</div>
                  <div className="stat-pill stat-pill--green"><i className="fas fa-check" /> {job.hire_count} hire</div>
                  <div className="stat-pill stat-pill--yellow"><i className="fas fa-comments" /> {job.interview_count} interview</div>
                </div>
                <div className="job-card__actions">
                  <Link to={`/jobs/${job.job_id}`} className="btn btn-primary btn-sm">View Candidates</Link>
                  <Link to={`/jobs/${job.job_id}/edit`} className="btn btn-ghost btn-sm"><i className="fas fa-edit" /></Link>
                  <button type="button" className="btn btn-ghost btn-sm text-danger" onClick={() => remove(job)}><i className="fas fa-trash" /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
      {!loading && jobs.length === 0 && (
        <div className="empty-state-full">
          <i className="fas fa-briefcase" />
          <h3>No Jobs Found</h3>
          {q ? <><p>No results for "<strong>{q}</strong>"</p><a href="#clear" onClick={(e) => { e.preventDefault(); setQ('') }}>Clear search</a></>
            : <><p>Start by posting your first job position.</p><Link to="/jobs/new" className="btn btn-primary mt-3">Post New Job</Link></>}
        </div>
      )}
    </>
  )
}
