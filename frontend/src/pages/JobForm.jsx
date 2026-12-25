import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../api'
import { useCrumbs, useShell } from '../components/Layouts'

// Job form, used for both "Post New Job" and "Edit Job".
export default function JobForm() {
  const { jobId } = useParams()
  const editing = Boolean(jobId)
  const heading = editing ? 'Edit Job' : 'Post New Job'
  useCrumbs([{ label: 'Jobs', to: '/jobs' }, { label: heading }])
  const navigate = useNavigate()
  const { flash } = useShell()
  const [form, setForm] = useState({ title: '', description: '', required_skills_text: '', required_gpa: '0', min_experience: '0', english_required: false, is_active: true })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (!editing) return
    api.job(jobId).then((j) => setForm({
      title: j.title, description: j.description, required_skills_text: '', required_gpa: String(j.required_gpa),
      min_experience: String(j.min_experience), english_required: j.english_required, is_active: j.is_active,
    })).catch((e) => setError(e.message))
  }, [jobId, editing])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      const body = { ...form, required_gpa: Number(form.required_gpa || 0), min_experience: Number(form.min_experience || 0) }
      if (editing) await api.updateJob(jobId, body)
      else await api.createJob(body)
      flash('success', editing ? 'Job updated.' : 'Job created.')
      navigate('/jobs')
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">{heading}</h1>
          <p className="page-subtitle">Define the role and AI matching requirements</p>
        </div>
      </div>
      <div className="row justify-content-center">
        <div className="col-lg-8">
          <div className="card-panel">
            <div className="card-panel__body">
              <form onSubmit={submit}>
                {error && <div className="form-text text-danger mb-3">{error}</div>}
                <div className="mb-4">
                  <label className="form-label fw-semibold" htmlFor="title">Job Title <span className="text-danger">*</span></label>
                  <input id="title" className="form-control" maxLength={200} required value={form.title} onChange={set('title')} />
                </div>
                <div className="mb-4">
                  <label className="form-label fw-semibold" htmlFor="description">Job Requirements <span className="text-danger">*</span></label>
                  <p className="form-text mb-2"><i className="fas fa-brain me-1 text-primary" />The AI uses this text for semantic matching and extracts the required skills from it. Be as detailed as possible — describe skills, technologies, responsibilities, and experience.</p>
                  <textarea id="description" className="form-control" rows={7} required value={form.description} onChange={set('description')} />
                </div>
                <div className="mb-4">
                  <label className="form-label fw-semibold" htmlFor="extra">Extra Required Skills (optional)</label>
                  <input id="extra" className="form-control" placeholder="kubernetes, aws" value={form.required_skills_text} onChange={set('required_skills_text')} />
                </div>
                <div className="row g-3 mb-4">
                  <div className="col-md-4">
                    <label className="form-label fw-semibold" htmlFor="gpa">Required GPA (0 = none)</label>
                    <input id="gpa" type="number" step="0.1" min="0" max="5" className="form-control" value={form.required_gpa} onChange={set('required_gpa')} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-semibold" htmlFor="exp">Min Experience (years)</label>
                    <input id="exp" type="number" min="0" max="60" className="form-control" value={form.min_experience} onChange={set('min_experience')} />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-semibold d-block">Options</label>
                    <div className="form-check mt-2">
                      <input id="eng" type="checkbox" className="form-check-input" checked={form.english_required} onChange={set('english_required')} />
                      <label className="form-check-label" htmlFor="eng">English Required</label>
                    </div>
                    <div className="form-check mt-1">
                      <input id="act" type="checkbox" className="form-check-input" checked={form.is_active} onChange={set('is_active')} />
                      <label className="form-check-label" htmlFor="act">Active Job</label>
                    </div>
                  </div>
                </div>
                <div className="d-flex gap-3">
                  <button type="submit" className="btn btn-primary px-4" disabled={busy}><i className="fas fa-save me-2" />{busy ? 'Saving…' : editing ? 'Update Job' : 'Create Job'}</button>
                  <Link to="/jobs" className="btn btn-ghost px-4">Cancel</Link>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
