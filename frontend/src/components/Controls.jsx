import { useLang } from '../i18n'
import { useTheme } from '../theme'

// Language (English / Arabic) and dark / light switches shown on every page.
export default function Controls({ float = false }) {
  const { lang, toggle: toggleLang } = useLang()
  const { theme, toggle: toggleTheme } = useTheme()
  return (
    <div className={`site-controls ${float ? 'site-controls--float' : ''}`}>
      <button type="button" className="site-ctl" onClick={toggleLang} title="Language">
        <i className="fas fa-language" /><span>{lang === 'ar' ? 'English' : 'العربية'}</span>
      </button>
      <button type="button" className="site-ctl" onClick={toggleTheme} title="Toggle theme">
        <i className={`fas ${theme === 'dark' ? 'fa-sun' : 'fa-moon'}`} />
      </button>
    </div>
  )
}
