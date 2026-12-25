import { useState } from 'react'
import { Link } from 'react-router-dom'
import { t } from '../i18n'
import { api } from '../api'
import useLoad from '../components/useLoad'

// Public list of open jobs.
export default function PublicJobs() {
  const [q, setQ] = useState('')
  const [applied, setApplied] = useState('')
  const { data: jobs, error, loading } = useLoad(() => api.jobs(applied), [applied])
  const total = jobs?.length ?? 0

  return (
    <>
      <div className="jobs-hero">
        <div className="container">
          <div className="d-flex align-items-center gap-3 mb-4">
            <h1><i className="fas fa-search me-2" style={{ color: '#6366f1', fontSize: 24 }} />Browse Open Jobs</h1>
            <span className="count-badge"><i className="fas fa-briefcase" />{total} {t(total === 1 ? 'position' : 'positions')}</span>
          </div>
          <form onSubmit={(e) => { e.preventDefault(); setApplied(q) }}>
            <div className="search-box">
              <i className="fas fa-search" style={{ color: '#475569', fontSize: 14, alignSelf: 'center' }} />
              <input type="text" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by job title or skill..." />
              <button type="submit"><i className="fas fa-search me-1" />Search</button>
            </div>
          </form>
          {applied && (
            <div className="mt-3" style={{ fontSize: 13, color: '#64748b' }}>
              Results for <strong style={{ color: '#818cf8' }}>"{applied}"</strong> —{' '}
              <a href="#clear" style={{ color: '#6366f1', textDecoration: 'none' }} onClick={(e) => { e.preventDefault(); setQ(''); setApplied('') }}>Clear</a>
            </div>
          )}
        </div>
      </div>

      <div className="container mt-4">
        {error && <div className="alert alert-danger">{error}</div>}
        {jobs?.length > 0 && (
          <div className="row g-3">
            {jobs.map((job) => (
              <div className="col-md-6 col-lg-4" key={job.job_id}>
                <div className="job-card">
                  <div className="job-card-company"><i className="fas fa-building" />Open position</div>
                  <div className="job-card-title">{job.title}</div>
                  <div className="job-card-snippet">{job.description.length > 120 ? `${job.description.slice(0, 119)}…` : job.description}</div>
                  <div className="job-meta">
                    {job.min_experience > 0 && <span className="job-meta-tag amber"><i className="fas fa-clock" />{job.min_experience}+ yrs exp</span>}
                    {job.required_gpa > 0 && <span className="job-meta-tag amber"><i className="fas fa-graduation-cap" />GPA {job.required_gpa}+</span>}
                    {job.english_required && <span className="job-meta-tag green"><i className="fas fa-language" />English Required</span>}
                    <span className="job-meta-tag"><i className="fas fa-users" />{job.candidate_count} applicant{job.candidate_count === 1 ? '' : 's'}</span>
                  </div>
                  <Link to={`/browse/${job.job_id}/apply`} className="btn-apply"><i className="fas fa-paper-plane me-1" />Apply Now</Link>
                </div>
              </div>
            ))}
          </div>
        )}
        {!loading && jobs?.length === 0 && (
          <div className="empty-state">
            <i className="fas fa-briefcase" />
            {applied ? (
              <>
                <h3>No jobs found for "{applied}"</h3>
                <p>Try a different search term or <a href="#all" style={{ color: '#6366f1' }} onClick={(e) => { e.preventDefault(); setQ(''); setApplied('') }}>browse all jobs</a>.</p>
              </>
            ) : (
              <>
                <h3>No open positions right now</h3>
                <p>Check back later for new job postings.</p>
              </>
            )}
          </div>
        )}
      </div>
    </>
  )
}
