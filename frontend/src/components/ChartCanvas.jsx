import { useEffect, useRef } from 'react'
import { Chart, registerables } from 'chart.js'

Chart.register(...registerables)

// Chart.js wrapper: (re)creates the chart when the config changes and applies the theme colours.
export default function ChartCanvas({ config, height, style }) {
  const ref = useRef(null)
  useEffect(() => {
    const dark = document.documentElement.getAttribute('data-theme') !== 'light'
    Chart.defaults.color = dark ? '#94a3b8' : '#475569'
    Chart.defaults.borderColor = dark ? 'rgba(148,163,184,0.1)' : 'rgba(0,0,0,0.06)'
    const chart = new Chart(ref.current.getContext('2d'), config)
    return () => chart.destroy()
  }, [JSON.stringify(config)]) // eslint-disable-line react-hooks/exhaustive-deps
  return <canvas ref={ref} height={height} style={style} />
}
