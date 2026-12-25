import { createContext, Fragment, useContext, useState } from 'react'
import { getLang, setLangValue, t } from './core'

const Ctx = createContext(null)
export { t }

// Remounts the tree on change so every literal is rebuilt through the translating JSX runtime.
export function LangProvider({ children }) {
  const [lang, setLang] = useState(getLang)
  const set = (next) => { setLangValue(next); setLang(next) }
  return (
    <Ctx.Provider value={{ lang, toggle: () => set(lang === 'ar' ? 'en' : 'ar') }}>
      <Fragment key={lang}>{children}</Fragment>
    </Ctx.Provider>
  )
}

export const useLang = () => useContext(Ctx)
