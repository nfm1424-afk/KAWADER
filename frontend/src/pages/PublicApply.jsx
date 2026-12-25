import { useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import useLoad from '../components/useLoad'
import { t } from '../i18n'

const ALLOWED = /\.(pdf|docx)$/i

// Public job page with the "Apply" card. Applying needs no account.
export default function PublicApply() {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const { data: job, error: loadError } = useLoad(() => api.job(jobId), [jobId])
  const input = useRef(null)
  const [file, setFile] = useState(null)
  const [drag, setDrag] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const pick = (f) => {
    setError('')
    if (!f) return
    if (!ALLOWED.test(f.name)) return setError('Only PDF or DOCX files are accepted.')
    if (f.size > 10 * 1024 * 1024) return setError('File must be under 10 MB.')
    setFile(f)
  }
  const submit = async (e) => {
    e.preventDefault()
    if (!file) return setError('Please choose your CV first.')
    setBusy(true)
    try {
      const { token } = await api.apply(jobId, file)
      navigate(`/result/${token}?job=${jobId}`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  if (loadError) return <div className="container mt-4"><div className="alert alert-danger">{loadError}</div></div>
  if (!job) return null

  return (
    <>
      <Link to="/browse" className="back-link"><i className="fas fa-arrow-left" />Back to Jobs</Link>
      <div className="apply-layout">
        <div className="job-info-card">
          <div className="job-company-label"><i className="fas fa-building" />Open position</div>
          <h1 className="job-title">{job.title}</h1>
          <div className="job-req-list">
            {job.min_experience > 0 && <span className="req-item req-item--amber"><i className="fas fa-clock" />{job.min_experience}+ Years Experience</span>}
            {job.required_gpa > 0 && <span className="req-item req-item--amber"><i className="fas fa-graduation-cap" />Min GPA {job.required_gpa}</span>}
            {job.english_required && <span className="req-item req-item--green"><i className="fas fa-language" />English Required</span>}
            <span className="req-item req-item--purple"><i className="fas fa-users" />{job.candidate_count} {t(job.candidate_count === 1 ? 'Applicant' : 'Applicants')}</span>
          </div>
          <div className="section-sub-label">Job Requirements</div>
          <div className="req-text">{job.description}</div>
          {job.required_skills?.length > 0 && (
            <>
              <div className="section-sub-label mt-4">Required Skills</div>
              <div className="job-req-list">{job.required_skills.map((s) => <span key={s} className="req-item req-item--purple">{s}</span>)}</div>
            </>
          )}
        </div>

        <div className="apply-card">
          <div className="apply-card-title"><i className="fas fa-paper-plane me-2" style={{ color: '#6366f1' }} />Apply for This Position</div>
          <div className="apply-card-sub">Upload your CV as a PDF or DOCX. Our AI will analyse it and show your match results instantly.</div>

          <form onSubmit={submit} id="applyForm">
            {error && <div className="alert alert-danger py-2 mb-3" style={{ fontSize: 13 }}>{error}</div>}
            <label
              className="file-zone" htmlFor="cvInput" id="dropZone"
              style={{ borderColor: drag ? '#6366f1' : file ? 'rgba(16,185,129,0.5)' : undefined }}
              onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]) }}
            >
              <i className="fas fa-file-pdf" />
              <div className="file-zone-title">Click to upload your CV</div>
              <div className="file-zone-sub">PDF or DOCX · Max 10 MB</div>
              {file && <div className="file-zone-name" style={{ display: 'block' }}>{file.name}</div>}
            </label>
            <div style={{ display: 'none' }}><input id="cvInput" ref={input} type="file" accept=".pdf,.docx" onChange={(e) => pick(e.target.files[0])} /></div>

            <div className="mb-3">
              <label className="form-label-custom">Selected File</label>
              <div style={{ fontSize: 13, color: file ? '#10b981' : '#475569', padding: '8px 0' }}>{file ? file.name : 'No file selected'}</div>
            </div>

            <button type="submit" className="btn-submit" disabled={busy}>
              {busy ? <><i className="fas fa-spinner fa-spin me-2" />Processing...</> : <><i className="fas fa-robot me-2" />Analyse with AI</>}
            </button>
          </form>
          <div className="apply-note"><i className="fas fa-shield-halved me-1" />Your CV is processed securely. No account needed. Results are shown immediately after analysis.</div>
        </div>
      </div>

      {busy && (
        <div className="processing-overlay show">
          <div className="processing-spinner" />
          <div className="processing-text">Analysing Your CV...</div>
          <div className="processing-sub">NLP extraction · Skills matching · AI scoring</div>
        </div>
      )}
    </>
  )
}
