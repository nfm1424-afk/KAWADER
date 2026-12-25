import { useEffect, useState } from 'react'

// Run an async loader on mount and expose { data, error, loading }.
export default function useLoad(loader, deps = []) {
  const [state, setState] = useState({ data: null, error: '', loading: true })
  useEffect(() => {
    let cancelled = false
    setState((s) => ({ ...s, loading: true, error: '' }))
    loader()
      .then((data) => !cancelled && setState({ data, error: '', loading: false }))
      .catch((err) => !cancelled && setState({ data: null, error: err.message, loading: false }))
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)
  return state
}
