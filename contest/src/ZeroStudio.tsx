import type { CSSProperties } from 'react'
import { PIXEL_ICONS } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import type { productSnapshot } from './product-snapshot'
import { useInViewMotion } from './motion'
import './ZeroStudio.css'

type StudioSnapshot = Extract<
  NonNullable<ReturnType<typeof productSnapshot>>,
  { kind: 'workspace' }
>
type Ground = readonly [number, number]
type Point = readonly [number, number, number?]

// One shared orthographic projection for the studio, files and signal paths.
function project([u, v, z = 0]: Point): readonly [number, number] {
  return [480 + (u - v) * 40, 268 + (u + v) * 20 - z]
}
function polygon(...points: Point[]) {
  return points.map((point) => project(point).join(',')).join(' ')
}
function path(points: readonly Ground[]) {
  return points
    .map((point, index) => `${index ? 'L' : 'M'}${project(point).join(' ')}`)
    .join(' ')
}

function Prism({
  u0,
  u1,
  v0,
  v1,
  z0,
  z1,
  className = '',
}: {
  u0: number
  u1: number
  v0: number
  v1: number
  z0: number
  z1: number
  className?: string
}) {
  return (
    <g className={className}>
      <polygon
        className="zero-prism-side"
        points={polygon([u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1])}
      />
      <polygon
        className="zero-prism-front"
        points={polygon([u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1])}
      />
      <polygon
        className="zero-prism-top"
        points={polygon([u0, v0, z1], [u1, v0, z1], [u1, v1, z1], [u0, v1, z1])}
      />
    </g>
  )
}

function GroundIcon({
  point,
  icon,
  size,
}: {
  point: Point
  icon: PixelIconName
  size: number
}) {
  const [x, y] = project(point)
  return (
    <g
      transform={`translate(${x} ${y}) matrix(1 .5 -1 .5 0 0) scale(${size / 16}) translate(-8 -8)`}
    >
      <path d={PIXEL_ICONS[icon]} fill="currentColor" />
    </g>
  )
}

const grid = Array.from({ length: 33 }, (_, i) => i - 16)
const traces: Ground[][] = [
  [
    [-12, -2.6],
    [-7, -2.6],
    [-7, -6],
    [-2, -6],
    [-2, -11],
  ],
  [
    [-12, 1],
    [-6, 1],
    [-6, -2],
    [-2.4, -2],
  ],
  [
    [-12, 5],
    [-7, 5],
    [-7, 3.4],
    [-4.5, 3.4],
    [-4.5, 1],
  ],
  [
    [-8, 8],
    [-2, 8],
    [-2, 6],
    [3, 6],
    [3, 4.8],
  ],
  [
    [1.8, -2.1],
    [4.4, -2.1],
    [4.4, -5.4],
    [12, -5.4],
  ],
  [
    [2, 0.6],
    [5.5, 0.6],
    [5.5, -2.6],
    [12, -2.6],
  ],
  [
    [4.2, 1.5],
    [6.2, 1.5],
    [6.2, 4.3],
    [12, 4.3],
  ],
  [
    [-4, -8],
    [2, -8],
    [2, -5],
    [7, -5],
    [7, -10],
  ],
]
const links: Ground[][] = [
  [
    [-3.4, 1.8],
    [-2.7, 1.8],
    [-2.7, 2.35],
    [-1.8, 2.35],
    [-1.8, 1.8],
  ],
  [
    [2.05, -0.65],
    [3.05, -0.65],
    [3.05, -1.25],
    [3.95, -1.25],
  ],
]

function Workstation({ snapshot }: { snapshot: StudioSnapshot }) {
  const u0 = -2.25,
    u1 = 2.05,
    v0 = -1.65,
    v1 = 1.8,
    base = 12,
    height = 140
  const plane = (a: number, b: number, c: number, d: number, z = base + 0.3) =>
    polygon([a, c, z], [b, c, z], [b, d, z], [a, d, z])
  // The display is tilted back from its hinge. Text is transformed with the
  // face itself, so the entire station shares an orthographic viewpoint.
  const screenPoint = (u: number, z: number, back = 0) =>
    project([u, v0 - ((z - base) / (height - base)) * 0.28 - back, z])
  const screenPlane = (
    a: number,
    b: number,
    z0: number,
    z1: number,
    back = 0,
  ) =>
    [
      screenPoint(a, z0, back),
      screenPoint(b, z0, back),
      screenPoint(b, z1, back),
      screenPoint(a, z1, back),
    ]
      .map((point) => point.join(','))
      .join(' ')
  const [screenX, screenY] = screenPoint(u0 + 0.22, height - 13)
  const input = snapshot.run[0],
    result = snapshot.run[1] ?? input
  return (
    <g className="zero-workstation">
      <polygon
        className="zero-ground-pad"
        points={plane(u0 - 0.18, u1 + 0.18, v0 - 0.18, v1 + 0.18, 0)}
      />
      <Prism
        u0={u0}
        u1={u1}
        v0={v0}
        v1={v1}
        z0={0}
        z1={base}
        className="zero-laptop-base"
      />
      <polygon
        className="zero-keyboard-bed"
        points={plane(u0 + 0.16, u1 - 0.16, v0 + 0.22, 0.61)}
      />
      <g className="zero-keyboard">
        {Array.from({ length: 40 }, (_, index) => {
          const col = index % 10,
            row = Math.floor(index / 10),
            u = u0 + 0.29 + col * 0.385,
            v = v0 + 0.36 + row * 0.405
          return (
            <polygon
              className="zero-key"
              data-tone={(col + row) % 10 === 0 ? 'accent' : 'default'}
              key={index}
              points={plane(u, u + 0.3, v, v + 0.31, base + 0.8)}
            />
          )
        })}
        <polygon
          className="zero-key"
          points={plane(-1.55, -0.89, 0.36, 0.52, base + 0.8)}
        />
        <polygon
          className="zero-key"
          points={plane(-0.74, 0.5, 0.36, 0.52, base + 0.8)}
        />
        <polygon
          className="zero-key"
          points={plane(0.65, 1.44, 0.36, 0.52, base + 0.8)}
        />
      </g>
      <polygon
        className="zero-trackpad"
        points={plane(-0.92, 0.78, 0.82, 1.55)}
      />
      <path
        className="zero-trackpad-seam"
        d={`M${project([-0.92, 1.3, base + 0.4]).join(' ')} L${project([0.78, 1.3, base + 0.4]).join(' ')}`}
      />
      <polygon
        className="zero-hinge"
        points={plane(u0 + 0.05, u1 - 0.05, v0, v0 + 0.18, base + 0.4)}
      />
      <polygon
        className="zero-laptop-port"
        points={polygon(
          [u0 + 0.3, v1 + 0.01, 3],
          [u0 + 0.82, v1 + 0.01, 3],
          [u0 + 0.82, v1 + 0.01, 7],
          [u0 + 0.3, v1 + 0.01, 7],
        )}
      />
      <polygon
        className="zero-screen-back"
        points={screenPlane(u0, u1, base, height, 0.12)}
      />
      <polygon
        className="zero-screen-plane"
        points={screenPlane(u0, u1, base, height)}
      />
      <polygon
        className="zero-screen-inset"
        points={screenPlane(u0 + 0.13, u1 - 0.13, base + 8, height - 8)}
      />
      <g
        transform={`matrix(1 .5 -.0875 1.04375 ${screenX} ${screenY})`}
        className="zero-screen-content"
      >
        <g transform="translate(5 5) scale(.72)">
          <path d={PIXEL_ICONS.chip} className="zero-screen-logo" />
        </g>
        <text x="22" y="15" className="zero-screen-brand">
          SOUP ZERO
        </text>
        <rect
          x="5"
          y="23"
          width="144"
          height="1"
          className="zero-screen-divider"
        />
        <text x="6" y="38" className="zero-screen-input">
          {compact(input[1], 27)}
        </text>
        <g className="zero-station" data-step="run">
          <rect
            x="5"
            y="48"
            width="144"
            height="47"
            className="zero-screen-response"
          />
          <rect
            x="5"
            y="48"
            width="144"
            height="47"
            className="zero-screen-flash"
          />
          <text x="13" y="62" className="zero-screen-caption">
            {compact(snapshot.labels[2], 14).toUpperCase()}
          </text>
          <text x="13" y="83" className="zero-screen-result">
            {compact(result[1], 12)}
          </text>
          <g transform="translate(129 57) scale(.7)">
            <path d={PIXEL_ICONS.check} className="zero-screen-logo" />
          </g>
        </g>
        <rect
          x="5"
          y="25"
          width="144"
          height="4"
          className="zero-screen-scan"
        />
      </g>
      <polyline
        className="zero-laptop-edge"
        points={plane(u0, u1, v1, v1, base)}
      />
    </g>
  )
}

function compact(value: string, max: number) {
  return value.length > max ? `${value.slice(0, max - 1)}…` : value
}

function StationLabel({
  label,
  value,
  x,
  y,
  width = 124,
}: {
  label: string
  value: string
  x: number
  y: number
  width?: number
}) {
  return (
    <g transform={`translate(${x} ${y})`} className="zero-station-label">
      <rect x={-width / 2} y="0" width={width} height="44" rx="0" />
      <text x="0" y="16" textAnchor="middle" className="zero-station-name">
        {compact(label, 14).toUpperCase()}
      </text>
      <text x="0" y="34" textAnchor="middle" className="zero-station-value">
        {compact(value, 17)}
      </text>
    </g>
  )
}

function TeachStation({ snapshot }: { snapshot: StudioSnapshot }) {
  const u = -3.4,
    v = 1.8,
    n = snapshot.teachRows.length
  return (
    <g className="zero-station" data-step="teach">
      {Array.from({ length: n }, (_, index) => (
        <g
          key={index}
          className={index === n - 1 ? 'zero-file-lift' : undefined}
        >
          <Prism
            u0={u - 0.64}
            u1={u + 0.64}
            v0={v - 0.83}
            v1={v + 0.83}
            z0={index * 8}
            z1={index * 8 + 6}
            className="zero-file-prism"
          />
          {index === n - 1 && (
            <g className="zero-file-icon">
              <GroundIcon
                point={[u, v, (n - 1) * 8 + 7]}
                icon="file"
                size={24}
              />
            </g>
          )}
        </g>
      ))}
      <StationLabel
        x={272}
        y={285}
        width={136}
        label={snapshot.labels[0]}
        value={snapshot.file}
      />
    </g>
  )
}

function OutputStation({
  label,
  value,
  point,
  tag,
}: {
  label: string
  value: string
  point: Ground
  tag: readonly [number, number]
}) {
  const [u, v] = point
  const [x, y] = project([u, v, 9])
  return (
    <g className="zero-station" data-step="check">
      <Prism
        u0={u - 0.6}
        u1={u + 0.6}
        v0={v - 0.6}
        v1={v + 0.6}
        z0={0}
        z1={8}
        className="zero-result-prism"
      />
      <polygon
        className="zero-result-inset"
        points={polygon(
          [u - 0.45, v - 0.45, 8],
          [u + 0.45, v - 0.45, 8],
          [u + 0.45, v + 0.45, 8],
          [u - 0.45, v + 0.45, 8],
        )}
      />
      <polygon
        className="zero-check-flash"
        points={polygon(
          [u - 0.45, v - 0.45, 8.2],
          [u + 0.45, v - 0.45, 8.2],
          [u + 0.45, v + 0.45, 8.2],
          [u - 0.45, v + 0.45, 8.2],
        )}
      />
      <g className="zero-result-glyph">
        <path
          d="M-7 0l5 5 11-11"
          transform={`translate(${x} ${y}) matrix(1 .5 -1 .5 0 0)`}
          stroke="currentColor"
          strokeWidth="3.6"
          strokeLinecap="square"
          fill="none"
        />
      </g>
      <StationLabel
        x={tag[0]}
        y={tag[1]}
        label={label}
        value={value}
        width={106}
      />
    </g>
  )
}

export function ZeroStudio({ snapshot }: { snapshot: StudioSnapshot }) {
  const motionRef = useInViewMotion(0.42)
  const description = `${snapshot.labels[0]}: ${snapshot.file}, ${snapshot.teachRows.map(([text, target]) => `${text} — ${target}`).join('; ')}. ${snapshot.labels[1]}: ${snapshot.check[0]} — expected ${snapshot.check[1]}. ${snapshot.labels[2]}: ${snapshot.run.map(([label, value]) => `${label} ${value}`).join('; ')}.`
  return (
    <div
      className="zero-studio"
      ref={motionRef}
      role="img"
      aria-label={description}
    >
      <svg
        className="zero-isometric-art"
        viewBox="0 0 960 456"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
        aria-hidden="true"
      >
        <g className="zero-floor-grid" fill="none">
          {grid.map((i) => (
            <path
              key={i}
              d={`${path([
                [i, -17],
                [i, 17],
              ])} ${path([
                [-17, i],
                [17, i],
              ])}`}
            />
          ))}
        </g>
        <g className="zero-floor-traces" fill="none">
          {traces.map((points, index) => (
            <path key={index} d={path(points)} />
          ))}
        </g>
        {links.map((points, index) => (
          <g key={index} className="zero-flow" data-flow={index}>
            <path className="zero-flow-shadow" d={path(points)} />
            <path className="zero-flow-line" d={path(points)} />
            {points.slice(1, -1).map((point, i) => {
              const [x, y] = project(point)
              return (
                <path
                  className="zero-flow-packet"
                  key={i}
                  d={`M${x} ${y - 3.5}l7 3.5 -7 3.5 -7 -3.5z`}
                />
              )
            })}
            {[0, 1].map((i) => (
              <g
                key={i}
                className="zero-moving-packet"
                style={
                  {
                    offsetPath: `path("${path(points)}")`,
                    '--zero-delay': `${(index === 0 ? 0 : 900) + i * 310}ms`,
                  } as CSSProperties
                }
              >
                <path className="zero-packet-halo" d="M0-8 15 0 0 8-15 0Z" />
                <path d="M0-5 9 0 0 5-9 0Z" />
              </g>
            ))}
          </g>
        ))}
        <TeachStation snapshot={snapshot} />
        <Workstation snapshot={snapshot} />
        <OutputStation
          label={snapshot.labels[1]}
          value={snapshot.check[1]}
          point={[3.95, -1.25]}
          tag={[688, 360]}
        />
      </svg>
    </div>
  )
}
