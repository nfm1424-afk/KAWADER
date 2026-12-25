import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { t } from '../i18n'
import useLoad from '../components/useLoad'
import { useCrumbs, useShell } from '../components/Layouts'
import { initial, title, scoreColor, fmtDate } from '../util'

// Job details on the left, ranked candidates on the right.
export default function JobDetail() {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const { flash } = useShell()
  const { data: jobs } = useLoad(api.myJobs, [jobId])
  const { data: rows, error, loading } = useLoad(() => api.candidates({ job: jobId }), [jobId])
  const job = jobs?.find((j) => String(j.job_id) === jobId)
  useCrumbs([{ label: 'Jobs', to: '/jobs' }, { label: job?.title || '…' }])

  if (error) return <div className="alert alert-danger">{error}</div>
  if (!job || loading) return <p className="text-muted">Loading…</p>
  const rejected = job.reject_count

  const remove = async () => {
    if (!window.confirm(t('Delete job and all candidates?'))) return
    await api.deleteJob(job.job_id)
    flash('success', `Job "${job.title}" deleted.`)
    navigate('/jobs')
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">{job.title}</h1>
          <p className="page-subtitle">Posted {fmtDate(job.created_at, { month: 'short', day: '2-digit', year: 'numeric' })}</p>
        </div>
        <div className="page-actions">
          <Link to={`/candidates/upload?job=${job.job_id}`} className="btn btn-primary"><i className="fas fa-upload me-2" />Upload CV</Link>
          <Link to={`/jobs/${job.job_id}/edit`} className="btn btn-outline-secondary"><i className="fas fa-edit me-2" />Edit</Link>
          <button type="button" className="btn btn-outline-danger" onClick={remove}><i className="fas fa-trash" /></button>
        </div>
      </div>

      <div className="row g-4 mb-4">
        <div className="col-lg-4">
          <div className="card-panel">
            <div className="card-panel__header">
              <h3 className="card-panel__title">Job Details</h3>
              <span className={`job-status ${job.is_active ? 'job-status--active' : 'job-status--inactive'}`}>{job.is_active ? 'Active' : 'Closed'}</span>
            </div>
            <div className="card-panel__body">
              <div className="detail-row"><span className="detail-label"><i className="fas fa-graduation-cap me-2" />Required GPA</span><span className="detail-value">{job.required_gpa || 'Not required'}</span></div>
              <div className="detail-row"><span className="detail-label"><i className="fas fa-clock me-2" />Min Experience</span><span className="detail-value">{job.min_experience} {t('years')}</span></div>
              <div className="detail-row"><span className="detail-label"><i className="fas fa-language me-2" />English Required</span><span className="detail-value">{job.english_required ? <span className="text-success">Yes</span> : <span className="text-muted">No</span>}</span></div>
              <hr className="divider" />
              <div className="detail-row"><span className="detail-label"><i className="fas fa-users me-2" />Total Applicants</span><span className="detail-value fw-bold">{job.candidate_count}</span></div>
              <div className="detail-row"><span className="detail-label"><i className="fas fa-check me-2 text-success" />Hire Ready</span><span className="detail-value text-success fw-bold">{job.hire_count}</span></div>
              <div className="detail-row"><span className="detail-label"><i className="fas fa-comments me-2 text-warning" />Interview</span><span className="detail-value text-warning fw-bold">{job.interview_count}</span></div>
              <div className="detail-row"><span className="detail-label"><i className="fas fa-times me-2 text-danger" />Rejected</span><span className="detail-value text-danger fw-bold">{rejected}</span></div>
              <div className="detail-row"><span className="detail-label"><i className="fas fa-brain me-2 text-primary" />Avg AI Score</span><span className="detail-value fw-bold">{job.avg_score}%</span></div>
            </div>
          </div>

          <div className="card-panel mt-4">
            <div className="card-panel__header"><h3 className="card-panel__title">Requirements</h3></div>
            <div className="card-panel__body">
              <p className="requirements-text">{job.description}</p>
              {job.required_skills?.length > 0 && (
                <div className="skills-cloud mt-3">{job.required_skills.map((s) => <span key={s} className="skill-tag skill-tag--neutral">{s}</span>)}</div>
              )}
            </div>
          </div>
        </div>

        <div className="col-lg-8">
          <div className="card-panel">
            <div className="card-panel__header">
              <h3 className="card-panel__title"><i className="fas fa-users me-2 text-primary" />Candidates ({rows.length})</h3>
              <Link to={`/candidates/upload?job=${job.job_id}`} className="btn btn-primary btn-sm"><i className="fas fa-plus me-1" />Add Candidate</Link>
            </div>
            <div className="card-panel__body p-0">
              {rows.length ? (
                <table className="table table-hover data-table mb-0">
                  <thead><tr><th>Rank</th><th>Candidate</th><th>AI Score</th><th>Skills Match</th><th>Recommendation</th><th>Actions</th></tr></thead>
                  <tbody>
                    {rows.map((c, i) => (
                      <tr key={c.key}>
                        <td><span className={`rank-medal ${i === 0 ? 'gold' : i === 1 ? 'silver' : i === 2 ? 'bronze' : ''}`}>{i + 1}</span></td>
                        <td>
                          <div className="candidate-cell">
                            <div className="candidate-avatar candidate-avatar--sm">{initial(c.name)}</div>
                            <div>
                              <Link to={`/candidates/${c.job_id}/${c.cv_id}`} className="candidate-name">{c.name || 'Unknown'}</Link>
                              <div className="candidate-email">{c.email || '—'}</div>
                            </div>
                          </div>
                        </td>
                        <td>
                          <div className="score-cell">
                            <div className="score-bar-wrap"><div className={`score-bar score-bar--${scoreColor(c.match_score)}`} style={{ width: `${c.match_score}%` }} /></div>
                            <span className={`score-value score-${scoreColor(c.match_score)}`}>{c.match_score}%</span>
                          </div>
                        </td>
                        <td><span className="skills-score">{Math.round(c.skills_score)}%</span></td>
                        <td><span className={`rec-badge rec-badge--${c.recommendation}`}>{title(c.recommendation)}</span></td>
                        <td><Link to={`/candidates/${c.job_id}/${c.cv_id}`} className="btn btn-ghost btn-xs" title="View"><i className="fas fa-eye" /></Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="empty-state py-5"><i className="fas fa-user-slash" /><p>No candidates yet. <Link to={`/candidates/upload?job=${job.job_id}`}>Upload a CV</Link> to start matching.</p></div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
