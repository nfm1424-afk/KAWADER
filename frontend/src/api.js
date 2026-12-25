// Thin wrapper over the Flask REST API. The JWT is kept in localStorage.
const BASE = '/api'
const TOKEN_KEY = 'kawader_token'

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY))

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function request(path, { method = 'GET', json, form, raw } = {}) {
  const headers = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  let body
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  } else if (form) {
    body = form
  }
  let res
  try {
    res = await fetch(BASE + path, { method, headers, body })
  } catch {
    throw new ApiError('Cannot reach the server', 0)
  }
  if (res.status === 401 && token && !path.startsWith('/auth/login') && !path.startsWith('/auth/register')) {
    // Stale session (expired token, or the user no longer exists): drop it and start from the sign-in page.
    setToken(null)
    window.location.assign('/login')
    return new Promise(() => {})
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new ApiError(data.error || data.detail || `Request failed (${res.status})`, res.status)
  }
  return raw ? res : res.json()
}

const qs = (params) => {
  const clean = Object.fromEntries(Object.entries(params || {}).filter(([, v]) => v !== '' && v != null))
  const s = new URLSearchParams(clean).toString()
  return s ? `?${s}` : ''
}
const fileForm = (file, extra = {}) => {
  const form = new FormData()
  form.append('file', file)
  Object.entries(extra).forEach(([k, v]) => form.append(k, v))
  return form
}

export const api = {
  register: (data) => request('/auth/register', { method: 'POST', json: data }),
  login: (email, password) => request('/auth/login', { method: 'POST', json: { email, password } }),
  me: () => request('/auth/me'),
  // public
  jobs: (q) => request(`/jobs${qs({ q })}`),
  job: (id) => request(`/job/${id}`),
  apply: (jobId, file) => request(`/job/${jobId}/apply`, { method: 'POST', form: fileForm(file) }),
  result: (token, jobId) => request(`/result/${token}${qs({ job: jobId })}`),
  // employer
  overview: () => request('/employer/overview'),
  myJobs: () => request('/employer/jobs'),
  createJob: (job) => request('/job/create', { method: 'POST', json: job }),
  updateJob: (id, job) => request(`/job/${id}`, { method: 'PUT', json: job }),
  deleteJob: (id) => request(`/job/${id}`, { method: 'DELETE' }),
  candidates: (params) => request(`/employer/candidates${qs(params)}`),
  candidate: (jobId, cvId) => request(`/employer/candidates/${jobId}/${cvId}`),
  deleteCandidate: (cvId) => request(`/employer/candidates/${cvId}`, { method: 'DELETE' }),
  employerUpload: (jobId, file) => request('/employer/upload', { method: 'POST', form: fileForm(file, { job_id: jobId }) }),
  downloadCv: async (cvId) => (await request(`/cv/${cvId}/file`, { raw: true })).blob(),
  explain: (jobId, candidateId, lang) => request(`/job/${jobId}/match/${candidateId}/explain?lang=${lang}`),
  advisorStatus: () => request('/advisor/status'),
  retrain: () => request('/admin/retrain', { method: 'POST' }),
}
