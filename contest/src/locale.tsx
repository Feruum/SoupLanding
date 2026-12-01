import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { getFooterGroups, soupLocales } from '../../src/soup/locales'
import type translations from './locale-copy.json'

type Language = keyof typeof translations
declare const __DEFAULT_INTERFACE_COPY__: (typeof translations)['en']
const defaultCopy = __DEFAULT_INTERFACE_COPY__
const defaultLanguage: Language = 'en'
const key = 'contest-language'

function isLanguage(value: string | null): value is Language {
  return value !== null && Object.hasOwn(soupLocales, value)
}

function readLanguage(): Language {
  const parameter = new URLSearchParams(location.search).get('lang')
  if (isLanguage(parameter)) return parameter
  try {
    const stored = localStorage.getItem(key)
    if (isLanguage(stored)) return stored
  } catch {
    /* URL selection still works without storage. */
  }
  return defaultLanguage
}

const LocaleContext = createContext({
  language: defaultLanguage as Language,
  copy: defaultCopy,
  select: (_language: Language) => {},
})

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState(readLanguage)
  const [dictionary, setDictionary] = useState<typeof translations>()
  const language =
    selected === defaultLanguage || dictionary ? selected : defaultLanguage
  useEffect(() => {
    if (selected === defaultLanguage || dictionary) return
    let current = true
    import('./locale-copy.json').then(
      ({ default: labels }) => {
        if (current) setDictionary(labels)
      },
      () => {
        if (current) setSelected(defaultLanguage)
      },
    )
    return () => {
      current = false
    }
  }, [selected, dictionary])
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  function select(next: Language) {
    setSelected(next)
    const url = new URL(location.href)
    url.searchParams.set('lang', next)
    history.replaceState(history.state, '', url)
    try {
      localStorage.setItem(key, next)
    } catch {
      /* optional persistence */
    }
  }
  return (
    <LocaleContext.Provider
      value={{ language, copy: dictionary?.[language] ?? defaultCopy, select }}
    >
      {children}
    </LocaleContext.Provider>
  )
}

export const useLocale = () => useContext(LocaleContext)

/** Original 52-language registry, in native labels and writing-system groups. */
export function FooterLanguages() {
  const { language, copy, select } = useLocale()
  return (
    <nav className="footer-languages wrap" aria-label={copy.language}>
      <div className="footer-language-heading">
        <h2>{copy.language}</h2>
        <span>{Object.keys(soupLocales).length}</span>
      </div>
      <div className="footer-language-groups">
        {getFooterGroups(language).map((group) => (
          <div
            key={group.script}
            className="footer-language-group"
            data-large={group.locales.length > 4}
          >
            <h3>{group.label}</h3>
            <ul>
              {group.locales
                .filter((locale) => isLanguage(locale.code))
                .map((locale) => {
                  const code = locale.code as Language
                  const href = new URL(location.href)
                  href.searchParams.set('lang', code)
                  return (
                    <li key={code}>
                      <a
                        href={`${href.search}${href.hash}`}
                        hrefLang={code}
                        lang={code}
                        dir={
                          soupLocales[code].direction === 'rtl' ? 'rtl' : 'ltr'
                        }
                        aria-current={language === code ? 'true' : undefined}
                        onClick={(event) => {
                          if (
                            event.metaKey ||
                            event.ctrlKey ||
                            event.shiftKey ||
                            event.altKey
                          )
                            return
                          event.preventDefault()
                          select(code)
                          window.scrollTo({ top: 0, behavior: 'instant' })
                          document
                            .getElementById('main')
                            ?.focus({ preventScroll: true })
                        }}
                      >
                        {locale.name}
                      </a>
                    </li>
                  )
                })}
            </ul>
          </div>
        ))}
      </div>
    </nav>
  )
}
