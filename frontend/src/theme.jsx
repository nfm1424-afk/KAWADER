import { createContext, useContext, useEffect, useState } from 'react'

// Dark / light theme (data-theme on <html>, saved in localStorage).
const Ctx = createContext(null)
const KEY = 'kawader-theme'
const read = () => { try { return localStorage.getItem(KEY) || 'dark' } catch { return 'dark' } }

export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(read)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try { localStorage.setItem(KEY, theme) } catch { /* private mode */ }
  }, [theme])
  return <Ctx.Provider value={{ theme, toggle: () => setTheme(theme === 'dark' ? 'light' : 'dark') }}>{children}</Ctx.Provider>
}

export const useTheme = () => useContext(Ctx)
