import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import translations from './locale-copy.json'
import {
  currentPresentationDictionary,
  loadPresentationDictionary,
  presentationText,
} from './presentation-copy'
import type { PresentationDictionary } from './presentation-copy'
import {
  defaultLanguage,
  isLanguage,
  languageOptions,
  languageStorageKey,
  resolveLanguage,
} from './locale-settings'
import type { Language } from './locale-settings'

function readStored(): string | null {
  try {
    return localStorage.getItem(languageStorageKey)
  } catch {
    return null
  }
}
function readLanguage(): Language {
  return resolveLanguage(
    new URLSearchParams(location.search).get('lang'),
    readStored(),
  )
}
function persistLanguage(next: Language, updateUrl = true) {
  if (updateUrl) {
    const url = new URL(location.href)
    url.searchParams.set('lang', next)
    history.replaceState(history.state, '', url)
  }
  try {
    localStorage.setItem(languageStorageKey, next)
  } catch {
    /* optional persistence */
  }
}
const LocaleContext = createContext({
  language: defaultLanguage as Language,
  copy: translations.en,
  dictionary: undefined as PresentationDictionary | undefined,
  select: (_language: Language) => {},
})
export function LocaleProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(readLanguage)
  const [dictionary, setDictionary] = useState(currentPresentationDictionary)
  useEffect(() => {
    if (language === 'en' || dictionary) return
    let current = true
    loadPresentationDictionary().then(
      (value) => {
        if (current) setDictionary(value)
      },
      () => {
        if (current) setDictionary({})
      },
    )
    return () => {
      current = false
    }
  }, [language, dictionary])
  useEffect(() => {
    if (language !== 'en' && !dictionary) return
    document.documentElement.lang = language
    const parameter = new URLSearchParams(location.search).get('lang')
    // Canonicalize removed links/storage without changing the current hash.
    if (parameter !== null) persistLanguage(language, parameter !== language)
    else if (readStored() !== null && !isLanguage(readStored()))
      persistLanguage(language, false)
  }, [language, dictionary])
  useEffect(() => {
    const syncLocation = () => {
      const next = readLanguage()
      setLanguage(next)
      const parameter = new URLSearchParams(location.search).get('lang')
      if (parameter !== null) persistLanguage(next, parameter !== next)
    }
    window.addEventListener('popstate', syncLocation)
    return () => window.removeEventListener('popstate', syncLocation)
  }, [])
  function select(next: Language) {
    setLanguage(next)
    persistLanguage(next)
  }
  return (
    <LocaleContext.Provider
      value={{ language, copy: translations[language], dictionary, select }}
    >
      {children}
    </LocaleContext.Provider>
  )
}
export function useLocale() {
  const locale = useContext(LocaleContext)
  return {
    ...locale,
    tr: (value: string) =>
      presentationText(value, locale.language, locale.dictionary),
  }
}

/** Native picker: keyboard/touch support without another dropdown state machine. */
export function HeaderLanguage({ onOpen }: { onOpen?: () => void }) {
  const { language, copy, select } = useLocale()
  return (
    <label className="header-language" title={copy.language}>
      <PixelIcon name="globe" size={16} />
      <span className="sr-only">{copy.language}</span>
      <select
        aria-label={copy.language}
        value={language}
        lang={language}
        onFocus={() => void loadPresentationDictionary().catch(() => undefined)}
        onPointerDown={() => {
          void loadPresentationDictionary().catch(() => undefined)
          onOpen?.()
        }}
        onChange={(event) => {
          if (isLanguage(event.target.value)) {
            onOpen?.()
            select(event.target.value)
          }
        }}
      >
        {languageOptions.map(({ code, name, direction }) => (
          <option key={code} value={code} lang={code} dir={direction}>
            {name}
          </option>
        ))}
      </select>
    </label>
  )
}

export function FooterLanguages() {
  const { language, copy, select } = useLocale()
  return (
    <nav className="footer-languages wrap" aria-label={copy.language}>
      <h2 className="footer-language-label" dir="auto">
        {copy.language}
      </h2>
      <ul>
        {languageOptions.map(({ code, name, direction }) => {
          const href = new URL(location.href)
          href.searchParams.set('lang', code)
          return (
            <li key={code}>
              <a
                href={`${href.search}${href.hash}`}
                hrefLang={code}
                lang={code}
                dir={direction}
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
                  document
                    .getElementById('main')
                    ?.focus({ preventScroll: true })
                  window.scrollTo({ top: 0, behavior: 'instant' })
                }}
              >
                {name}
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
