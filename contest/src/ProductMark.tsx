import { PIXEL_ICONS } from '../../src/soup/PixelIcon'
import type { Project } from './model'
import { projectIdentity } from './product-hero'

/** One original isometric plate. The same silhouette is used for the stack,
 * navigation, product identity, and resource thumbnails. */
export function ProductPlate({
  project,
  filled = true,
}: {
  project: Project
  filled?: boolean
}) {
  const { tone, glyph } = projectIdentity(project)
  return (
    <g className="product-plane" data-tone={tone} data-filled={filled}>
      <polygon
        className="product-plane-left"
        points="-112,0 0,56 0,73 -112,17"
      />
      <polygon
        className="product-plane-right"
        points="0,56 112,0 112,17 0,73"
      />
      <polygon className="product-plane-top" points="0,-56 112,0 0,56 -112,0" />
      <path
        className="product-plane-grid"
        d="M-84 -14 L28 42 M-56 -28 L56 28 M-28 -42 L84 14 M-84 14 L28 -42 M-56 28 L56 -28 M-28 42 L84 -14"
        fill="none"
      />
      {glyph && (
        <g transform="matrix(1 .5 -1 .5 0 0) scale(3.25) translate(-8 -8)">
          <path
            d={PIXEL_ICONS[glyph]}
            fill="currentColor"
            shapeRendering="crispEdges"
          />
        </g>
      )}
    </g>
  )
}

export function ProductMark({
  project,
  className = '',
}: {
  project: Project
  className?: string
}) {
  return (
    <svg
      className={`product-layer-mark ${className}`}
      viewBox="-122 -64 244 146"
      aria-hidden="true"
      focusable="false"
    >
      <ProductPlate project={project} />
    </svg>
  )
}
