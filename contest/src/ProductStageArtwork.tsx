import { useEffect, useRef } from 'react'
import { attachParticleField } from '../../src/soup/motion/particle-field'
import {
  stageHeight,
  stageWidth,
  stagePixelGroups,
  stagePixelPath,
} from './stage-particles'

const tones = ['is-faint', 'is-mid', 'is-bright']

export function ProductStageArtwork() {
  const art = useRef<HTMLDivElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  useEffect(() => {
    const background = art.current
    const coordinates = svg.current
    const surface = background?.parentElement
    if (!background || !coordinates || !surface) return
    const paths = coordinates.querySelectorAll<SVGPathElement>(
      'path[data-particle-group]',
    )
    return attachParticleField({
      surface,
      stateElement: background,
      coordinates,
      groups: stagePixelGroups.map((group, i) => ({
        ...group,
        path: paths[i],
      })),
      drawPoint: stagePixelPath,
      radius: (width) => Math.max(65, Math.min(145, width * 0.16)),
      capturePointer: false,
    })
  }, [])
  return (
    <div
      className="product-stage-art"
      ref={art}
      aria-hidden="true"
      data-particle-state="idle"
    >
      <svg
        ref={svg}
        viewBox={`0 0 ${stageWidth} ${stageHeight}`}
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
      >
        {stagePixelGroups.map((group) => (
          <path
            key={group.id}
            data-particle-group={group.id}
            className={`product-stage-pixels ${tones[group.level]}`}
            d={group.restPath}
          />
        ))}
      </svg>
      <div className="product-stage-glow" />
    </div>
  )
}
