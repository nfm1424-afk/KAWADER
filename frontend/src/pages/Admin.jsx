import { useState } from 'react'
import { api } from '../api'
import { useCrumbs } from '../components/Layouts'

export default function Admin() {
  useCrumbs([{ label: 'Admin Panel' }])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const retrain = async () => {
    setBusy(true)
    setMessage('')
    try { setMessage(JSON.stringify(await api.retrain())) } catch (e) { setMessage(e.message) } finally { setBusy(false) }
  }
  return (
    <>
      <div className="page-header">
        <div><h1 className="page-title">Admin Panel</h1><p className="page-subtitle">System controls</p></div>
      </div>
      <div className="card-panel">
        <div className="card-panel__header"><h3 className="card-panel__title">Skill-extraction model</h3></div>
        <div className="card-panel__body">
          <p className="text-muted">Retraining needs an annotated CV dataset, which the backend does not include yet; the server will report this.</p>
          <button className="btn btn-primary" onClick={retrain} disabled={busy}>Trigger retraining</button>
          {message && <p className="mt-3"><code>{message}</code></p>}
        </div>
      </div>
    </>
  )
}
