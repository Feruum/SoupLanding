import { useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { attachParticleField } from '../motion/particle-field'
import { bindProcessVisibility } from '../motion/process-visibility'
import {
  createOrnamentGroups,
  ornamentCount,
  ornamentDisplayHeight,
  ornamentDisplayPitch,
  ornamentGlyphPath,
  ornamentHeight,
  ornamentPitch,
} from './ascii-ornament'
import './ornament-band.css'

const pauseKey = 'soup-ornament-scroll-paused'
const pauseEvent = 'soup-ornament-scroll-change'

/** A repeated qoshqar muyiz divider drawn with the shared ASCII glyphs. */
export function OrnamentBand({
  className = '',
  pauseLabel = 'Pause ornament scrolling',
  resumeLabel = 'Resume ornament scrolling',
}: {
  className?: string
  pauseLabel?: string
  resumeLabel?: string
}) {
  const band = useRef<HTMLDivElement>(null)
  const art = useRef<SVGSVGElement>(null)
  const [count, setCount] = useState(() => ornamentCount(1756))
  const [paused, setPaused] = useState(false)
  const groups = useMemo(() => createOrnamentGroups(count), [count])
  useEffect(() => {
    const sync = () => {
      try {
        setPaused(localStorage.getItem(pauseKey) === 'true')
      } catch {
        // The button remains usable with storage disabled.
      }
    }
    const syncLocal = (event: Event) =>
      setPaused((event as CustomEvent<boolean>).detail)
    sync()
    window.addEventListener('storage', sync)
    window.addEventListener(pauseEvent, syncLocal)
    return () => {
      window.removeEventListener('storage', sync)
      window.removeEventListener(pauseEvent, syncLocal)
    }
  }, [])
  useEffect(() => {
    const element = band.current
    if (!element) return
    const resize = () => setCount(ornamentCount(element.clientWidth))
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    const stop = bindProcessVisibility(element)
    return () => {
      observer.disconnect()
      stop()
    }
  }, [])
  useEffect(() => {
    if (!band.current || !art.current) return
    const paths = art.current.querySelectorAll<SVGPathElement>(
      'path[data-particle-group]',
    )
    return attachParticleField({
      surface: band.current,
      coordinates: art.current,
      groups: groups.map((group, i) => ({ ...group, path: paths[i] })),
      drawPoint: ornamentGlyphPath,
      radius: () => 62,
    })
  }, [groups])
  const toggle = () => {
    const next = !paused
    setPaused(next)
    try {
      localStorage.setItem(pauseKey, String(next))
    } catch {
      // Keep the current page's preference when storage is unavailable.
    }
    window.dispatchEvent(new CustomEvent(pauseEvent, { detail: next }))
  }
  return (
    <div className="oyu-band-frame">
      <div
        ref={band}
        className={`oyu-band ${className}`}
        aria-hidden="true"
        data-particle-state="idle"
        data-scroll-paused={paused}
      >
        <div
          className="oyu-band-track"
          style={{ '--oyu-step': `${ornamentDisplayPitch}px` } as CSSProperties}
        >
          <svg
            ref={art}
            viewBox={`0 0 ${count * ornamentPitch} ${ornamentHeight}`}
            width={count * ornamentDisplayPitch}
            height={ornamentDisplayHeight}
            focusable="false"
          >
            {groups.map((group, index) => (
              <path
                key={index}
                data-particle-group={index}
                d={group.restPath}
                fill="currentColor"
              />
            ))}
          </svg>
        </div>
      </div>
      <button
        type="button"
        className="oyu-band-toggle"
        aria-label={paused ? resumeLabel : pauseLabel}
        title={paused ? resumeLabel : pauseLabel}
        onClick={toggle}
      >
        <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
          <path
            d={paused ? 'M5 3L13 8L5 13Z' : 'M4 3H7V13H4ZM9 3H12V13H9Z'}
            fill="currentColor"
          />
        </svg>
      </button>
    </div>
  )
}
