import { AR } from './ar'

// Language state lives in a module variable so the custom JSX runtime (jsx-runtime.js) can translate
// every literal string while elements are created. The provider remounts the tree when it changes.
const KEY = 'kawader-lang'
// The state sits on globalThis so that even if a bundler loads this file twice (e.g. a stale dev
// pre-bundle of the JSX runtime), every copy sees the same language.
const state = (globalThis.__kawaderLang ||= { lang: 'en', init: false })
if (!state.init) {
  state.init = true
  try { state.lang = localStorage.getItem(KEY) === 'ar' ? 'ar' : 'en' } catch { /* private mode */ }
}

export const getLang = () => state.lang
export function setLangValue(next) {
  state.lang = next
  try { localStorage.setItem(KEY, next) } catch { /* private mode */ }
  document.documentElement.lang = next
  document.documentElement.dir = next === 'ar' ? 'rtl' : 'ltr'
}
setLangValue(state.lang)

// t('Some text') -> Arabic when the site language is Arabic. Whitespace around the text is kept.
export function t(s) {
  if (state.lang !== 'ar' || typeof s !== 'string') return s
  const core = s.trim()
  const hit = AR[core]
  if (hit === undefined) return s
  return s.slice(0, s.indexOf(core)) + hit + s.slice(s.indexOf(core) + core.length)
}

const ATTRS = ['placeholder', 'title', 'aria-label', 'alt']

export function translateProps(props) {
  if (state.lang !== 'ar' || !props) return props
  let out = props
  const copy = () => (out === props ? (out = { ...props }) : out)
  const c = props.children
  if (typeof c === 'string') {
    const n = t(c)
    if (n !== c) copy().children = n
  } else if (Array.isArray(c)) {
    let changed = false
    const next = c.map((x) => {
      if (typeof x !== 'string') return x
      const n = t(x)
      if (n !== x) changed = true
      return n
    })
    if (changed) copy().children = next
  }
  for (const a of ATTRS) {
    if (typeof props[a] === 'string') {
      const n = t(props[a])
      if (n !== props[a]) copy()[a] = n
    }
  }
  return out
}
