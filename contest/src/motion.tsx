import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import type { Project } from './model'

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
