import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import type { Project } from './model'

const greetings = [
  'Hello',
  'Сәлем',
  'Привет',
  'Bonjour',
  'Ciao',
  'こんにちは',
  'مرحبًا',
]

// A small greeting inside the painted hero, never a loading screen. The
// hero mounts only when the catalogue is ready; deep links skip the greeting.
export function useIntro() {
  const [phase, setPhase] = useState<'intro' | 'done'>(() =>
    !location.hash && !matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 'intro'
      : 'done',
  )
  useEffect(() => {
    if (phase !== 'intro') return
    const timer = setTimeout(() => setPhase('done'), 1100)
    return () => clearTimeout(timer)
  }, [phase])
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const skip = () => setPhase('done')
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Tab' || event.key === 'Escape') skip()
    }
    const preference = () => {
      if (reduced.matches) skip()
    }
    reduced.addEventListener('change', preference)
    window.addEventListener('keydown', key)
    window.addEventListener('hashchange', skip)
    return () => {
      reduced.removeEventListener('change', preference)
      window.removeEventListener('keydown', key)
      window.removeEventListener('hashchange', skip)
    }
  }, [])
  return phase
}

export function Intro({ phase }: { phase: 'intro' | 'done' }) {
  if (phase === 'done') return null
  return (
    <div className="intro-greeting-field" aria-hidden="true">
      <div className="intro-core">
        <img src="./brand/mark.svg" alt="" className="intro-mark" />
        <div className="intro-greeting">
          {greetings.map((g, index) => (
            <span
              key={g}
              dir="auto"
              style={{ '--greeting-index': index } as CSSProperties}
            >
              {g}
            </span>
          ))}
        </div>
        <div className="intro-pixels">
          {Array.from({ length: 7 }, (_, i) => (
            <i key={i} style={{ '--pixel-index': i } as CSSProperties} />
          ))}
        </div>
      </div>
    </div>
  )
}

export function useInViewMotion(threshold = 0) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let visible = false
    const sync = () =>
      el.toggleAttribute('data-moving', visible && !document.hidden)
    const observer = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting && entry.intersectionRatio >= threshold
        sync()
      },
      { threshold },
    )
    observer.observe(el)
    document.addEventListener('visibilitychange', sync)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
    }
  }, [threshold])
  return ref
}

export function Orbit({
  projects,
  glyphFor,
}: {
  projects: readonly Project[]
  glyphFor: (project: Project) => PixelIconName
}) {
  const ref = useInViewMotion()
  return (
    <div ref={ref} className="orbit-field" aria-hidden="true">
      <div className="orbit-ring orbit-ring-outer" />
      <div className="orbit-ring orbit-ring-inner" />
      <div className="orbit-core">
        <img src="./brand/mark.svg" alt="" />
      </div>
      {projects.map((project, index) => (
        <div
          className="orbit-node"
          key={project.id}
          style={
            {
              '--orbit-index': index,
              '--orbit-count': Math.max(1, projects.length),
              '--orbit-x': `${Math.cos((index * 2 * Math.PI) / projects.length) * 86}px`,
              '--orbit-y': `${Math.sin((index * 2 * Math.PI) / projects.length) * 32}px`,
            } as CSSProperties
          }
        >
          <PixelIcon name={glyphFor(project)} size={22} />
        </div>
      ))}
    </div>
  )
}

export function jumpTo(id: string, animated = true) {
  const target = document.getElementById(id)
  if (!target) return
  target.scrollIntoView({
    block: 'start',
    inline: 'nearest',
    behavior:
      animated && !matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'smooth'
        : 'auto',
  })
  target.querySelector<HTMLElement>('h2,h3')?.focus({ preventScroll: true })
}
