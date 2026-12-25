// Kawader AI logo: a "K" made of a stem and two strokes whose ends are network nodes (talent + AI).
export function LogoMark({ size = 40, radius = 12 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Kawader AI" className="logo-mark" style={{ borderRadius: radius, flex: 'none' }}>
      <defs>
        <linearGradient id="kawader-g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6366f1" />
          <stop offset="0.6" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#14b8a6" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="13" fill="url(#kawader-g)" />
      <g fill="none" stroke="#fff" strokeWidth="4.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M15.5 11.5v25" />
        <path d="M32.5 11.5 18 24.5" />
        <path d="M21 25.5l11.5 11" />
      </g>
      <g fill="#fff"><circle cx="32.5" cy="11.5" r="3.4" /><circle cx="32.5" cy="36.5" r="3.4" /></g>
      <circle cx="38.5" cy="24" r="2.2" fill="#99f6e4" />
    </svg>
  )
}

export const BRAND = 'Kawader AI'
