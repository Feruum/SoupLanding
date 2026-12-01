import { useEffect, useRef } from 'react'
import { attachParticleField } from '../motion/particle-field'
import {
  ornamentGroups,
  ornamentGlyphPath,
  ornamentHeight,
  ornamentTrackWidth,
} from './ascii-ornament'
import './ornament-band.css'

/** A repeated qoshqar muyiz divider drawn with the shared ASCII glyphs. */
export function OrnamentBand({ className = '' }: { className?: string }) {
  const band = useRef<HTMLDivElement>(null)
  const art = useRef<SVGSVGElement>(null)
  useEffect(() => {
    if (!band.current || !art.current) return
    const paths = art.current.querySelectorAll<SVGPathElement>(
      'path[data-particle-group]',
    )
    return attachParticleField({
      surface: band.current,
      coordinates: art.current,
      groups: ornamentGroups.map((group, i) => ({ ...group, path: paths[i] })),
      drawPoint: ornamentGlyphPath,
      radius: () => 62,
    })
  }, [])
  return (
    <div
      ref={band}
      className={`oyu-band ${className}`}
      aria-hidden="true"
      data-particle-state="idle"
    >
      <div className="oyu-band-track">
        <svg
          ref={art}
          viewBox={`0 0 ${ornamentTrackWidth} ${ornamentHeight}`}
          focusable="false"
        >
          {ornamentGroups.map((group, index) => (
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
