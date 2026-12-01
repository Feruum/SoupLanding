import { useEffect, useRef, useState } from 'react'

type ThemeChoice = 'system' | 'dark' | 'light'
const KEY = 'contest-theme'
function readChoice(): ThemeChoice {
  try {
    const value = localStorage.getItem(KEY)
    if (value === 'dark' || value === 'light') return value
  } catch {
    /* storage may be unavailable */
  }
  return 'system'
}

export function useTheme() {
  const [choice, setChoice] = useState<ThemeChoice>(readChoice)
  const [systemDark, setSystemDark] = useState(
    () => matchMedia('(prefers-color-scheme: dark)').matches,
  )
  const origin = useRef({ x: innerWidth - 36, y: 36 })
  const resolved =
    choice === 'system' ? (systemDark ? 'dark' : 'light') : choice
  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)')
    const change = () => setSystemDark(system.matches)
    system.addEventListener('change', change)
    return () => system.removeEventListener('change', change)
  }, [])
  useEffect(() => {
    const root = document.documentElement
    const next = resolved
    let current = true
    let transition: ViewTransition | undefined
    const commit = () => {
      // skipTransition can still invoke the update callback. A superseded
      // render must never replace the newest choice or notify canvas palettes.
      if (!current || root.dataset.theme === next) return
      root.dataset.theme = next
      window.dispatchEvent(
        new CustomEvent('omarchy-theme', { detail: { theme: next } }),
      )
    }
    if (
      root.dataset.theme &&
      root.dataset.theme !== next &&
      typeof document.startViewTransition === 'function' &&
      !matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      root.setAttribute('data-soup-theme-transition', '')
      root.style.setProperty('--soup-theme-y', `${origin.current.y}px`)
      root.style.setProperty('--soup-theme-x', `${origin.current.x}px`)
      try {
        transition = document.startViewTransition(commit)
        // Superseded/skipped transitions reject ready in Firefox and other
        // implementations even when the actual theme update succeeds.
        void transition.ready.catch(() => {})
        void transition.finished
          .catch(() => {})
          .finally(() => {
            if (current) root.removeAttribute('data-soup-theme-transition')
          })
      } catch {
        root.removeAttribute('data-soup-theme-transition')
        commit()
      }
    } else commit()
    try {
      localStorage.setItem(KEY, choice)
    } catch {
      /* theme still works without storage */
    }
    return () => {
      current = false
      // The prior transition may have captured a screenshot already. End it
      // before the next effect starts and guard every asynchronous callback.
      transition?.skipTransition()
      if (transition) root.removeAttribute('data-soup-theme-transition')
    }
  }, [choice, resolved])
  function toggle(button: HTMLButtonElement) {
    const rect = button.getBoundingClientRect()
    origin.current = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    }
    setChoice((previous) =>
      (previous === 'system' ? (systemDark ? 'dark' : 'light') : previous) ===
      'dark'
        ? 'light'
        : 'dark',
    )
  }
  return { resolved, toggle }
}
