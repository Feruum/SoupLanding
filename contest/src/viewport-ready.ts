import { useEffect, useRef, useState } from 'react'

/** A stable placeholder preserves scroll access to progressively loaded artwork. */
export function useViewportReady<T extends HTMLElement>(eager = false) {
  const ref = useRef<T>(null)
  const [seen, setSeen] = useState(eager)
  const ready = eager || seen
  useEffect(() => {
    if (ready || !ref.current) return
    if (typeof IntersectionObserver === 'undefined') {
      setSeen(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return
        setSeen(true)
        observer.disconnect()
      },
      { rootMargin: '220px' },
    )
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ready])
  return { ref, ready }
}
