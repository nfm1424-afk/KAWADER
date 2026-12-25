import { useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api } from '../api'
import useLoad from '../components/useLoad'
import { useCrumbs, useShell } from '../components/Layouts'

const ALLOWED = /\.(pdf|docx)$/i

// A company uploads a candidate CV for one of its jobs.
export default function Upload() {
  useCrumbs([{ label: 'Candidates', to: '/candidates' }, { label: 'Upload CV' }])
  const navigate = useNavigate()
  const { flash } = useShell()
  const [params] = useSearchParams()
  const { data: jobs } = useLoad(api.myJobs, [])
  const [jobId, setJobId] = useState(params.get('job') || '')
  const [file, setFile] = useState(null)
  const [drag, setDrag] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const input = useRef(null)

  const pick = (f) => {
    setError('')
    if (!f) return
    if (!ALLOWED.test(f.name)) return setError('Only PDF or DOCX files are accepted.')
    if (f.size > 10 * 1024 * 1024) return setError('File must be under 10 MB.')
    setFile(f)
  }
  const submit = async (e) => {
    e.preventDefault()
    if (!jobId) return setError('Select a job position.')
    if (!file) return setError('Choose a CV file.')
    setBusy(true)
    setError('')
    try {
      const r = await api.employerUpload(jobId, file)
      flash('success', 'CV processed successfully.')
      navigate(`/candidates/${r.job_id}/${r.cv_id}`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  const step = (icon, tone, label) => (
    <div className="pipeline-step"><div className={`pipeline-icon pipeline-icon--${tone}`}><i className={`fas ${icon}`} /></div><div className="pipeline-label">{label}</div></div>
  )
  const arrow = <div className="pipeline-arrow"><i className="fas fa-chevron-right" /></div>

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Upload Candidate CV</h1>
          <p className="page-subtitle">AI will automatically extract and match the candidate</p>
        </div>
      </div>
      <div className="row justify-content-center">
        <div className="col-lg-7">
          <div className="ai-pipeline-card mb-4">
            {step('fa-file-pdf', 'blue', 'Extract PDF')}{arrow}
            {step('fa-wand-magic-sparkles', 'purple', 'NLP Analysis')}{arrow}
            {step('fa-brain', 'indigo', 'Semantic Match')}{arrow}
            {step('fa-chart-bar', 'green', 'Score & Rank')}
          </div>

          <div className="card-panel">
            <div className="card-panel__body">
              <form onSubmit={submit} id="uploadForm">
                {error && <div className="form-text text-danger mb-3">{error}</div>}
                <div className="mb-4">
                  <label className="form-label fw-semibold" htmlFor="job">Job Position <span className="text-danger">*</span></label>
                  <select id="job" className="form-select" value={jobId} onChange={(e) => setJobId(e.target.value)}>
                    <option value="">-- Select a Job Position --</option>
                    {jobs?.filter((j) => j.is_active).map((j) => <option key={j.job_id} value={j.job_id}>{j.title}</option>)}
                  </select>
                </div>

                <div className="mb-4">
                  <label className="form-label fw-semibold">CV File (PDF or DOCX) <span className="text-danger">*</span></label>
                  <div className={`upload-zone ${drag ? 'upload-zone--drag' : ''} ${file ? 'upload-zone--selected' : ''}`}
                    onClick={() => input.current.click()}
                    onDragOver={(e) => { e.preventDefault(); setDrag(true) }} onDragLeave={() => setDrag(false)}
                    onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files[0]) }}>
                    {!file ? (
                      <div className="upload-zone__content">
                        <div className="upload-zone__icon"><i className="fas fa-cloud-upload-alt" /></div>
                        <div className="upload-zone__title">Drag & drop CV here</div>
                        <div className="upload-zone__sub">or click to browse</div>
                        <div className="upload-zone__hint">Maximum 10 MB · PDF or DOCX</div>
                      </div>
                    ) : (
                      <div className="upload-zone__selected">
                        <i className="fas fa-file-pdf text-danger me-2" /><span>{file.name}</span><span className="ms-2 text-muted">({Math.round(file.size / 1024)} KB)</span>
                      </div>
                    )}
                    <input ref={input} type="file" accept=".pdf,.docx" style={{ display: 'none' }} onChange={(e) => pick(e.target.files[0])} />
                  </div>
                </div>

                <button type="submit" className="btn btn-primary w-100 btn-lg" disabled={busy}>
                  {busy ? <span><span className="spinner-border spinner-border-sm me-2" />Processing… This may take a few seconds</span> : <span><i className="fas fa-brain me-2" />Analyze CV with AI</span>}
                </button>
              </form>
            </div>
          </div>

          <div className="card-panel mt-4">
            <div className="card-panel__header"><h3 className="card-panel__title"><i className="fas fa-sparkles me-2 text-primary" />What AI Extracts</h3></div>
            <div className="card-panel__body">
              <div className="row g-3">
                {[['fa-user', 'Name'], ['fa-envelope', 'Email'], ['fa-phone', 'Phone'], ['fa-code', 'Skills'], ['fa-graduation-cap', 'GPA'], ['fa-clock', 'Experience'], ['fa-percentage', 'Match Score']].map(([icon, label]) => (
                  <div className="col-6" key={label}><div className="extract-item"><i className={`fas ${icon} text-primary`} /> {label}</div></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
