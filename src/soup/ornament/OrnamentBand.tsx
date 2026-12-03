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

/** A repeated qoshqar muyiz divider drawn with the shared ASCII glyphs. */
export function OrnamentBand({ className = '' }: { className?: string }) {
  const band = useRef<HTMLDivElement>(null)
  const art = useRef<SVGSVGElement>(null)
  const [count, setCount] = useState(() => ornamentCount(1756))
  const groups = useMemo(() => createOrnamentGroups(count), [count])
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
  return (
    <div
      ref={band}
      className={`oyu-band ${className}`}
      aria-hidden="true"
      data-particle-state="idle"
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
  )
}
