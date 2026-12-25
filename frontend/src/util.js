import { getLang } from './i18n/core'

// Shared helpers for the dashboard pages.
export const scoreColor = (s) => (s >= 60 ? 'success' : s >= 40 ? 'warning' : 'danger')
export const scoreHex = (s) => (s >= 60 ? '#10b981' : s >= 40 ? '#f59e0b' : '#ef4444')
export const title = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : '')
export const initial = (name) => (name || '?').trim().charAt(0).toUpperCase()
export const fmtDate = (iso, opts = { month: 'short', day: '2-digit' }) => (iso ? new Date(iso).toLocaleDateString(getLang() === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-US', opts) : '')
export const num = (x, d = 1) => Number(x ?? 0).toFixed(d)
export const REC_ICON = { hire: 'fa-check', interview: 'fa-comments', reject: 'fa-times' }
export const COMPARE_COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#3b82f6']
