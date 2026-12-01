import type { CSSProperties } from 'react'
import { PIXEL_ICONS } from '../../src/soup/PixelIcon'
import { useInViewMotion } from './motion'
import './WallTrafficScene.css'

type Ground = readonly [number, number]
type Point = readonly [number, number, number?]

// Original orthographic projection: two equally spaced axes and a vertical
// height. The floor, boundary and request paths all share the same grid.
function project([u, v, z = 0]: Point): readonly [number, number] {
  return [480 + (u - v) * 40, 282 + (u + v) * 20 - z]
}

function polygon(...points: Point[]) {
  return points.map((point) => project(point).join(',')).join(' ')
}

function route(points: readonly Ground[]) {
  return points
    .map((point, i) => `${i === 0 ? 'M' : 'L'}${project(point).join(' ')}`)
    .join(' ')
}

const traffic = [
  {
    outcome: 'allow',
    points: [
      [-10, -4.2],
      [-6.4, -4.2],
      [-6.4, -1.7],
      [3.5, -1.7],
    ] as const,
  },
  {
    outcome: 'block',
    points: [
      [-9, 4.6],
      [-5.5, 4.6],
      [-5.5, 2.4],
      [-2.2, 2.4],
    ] as const,
  },
] as const

const ambientTraces: Ground[][] = [
  [
    [-13, -0.8],
    [-8.9, -0.8],
    [-8.9, -5.3],
    [-6.8, -5.3],
    [-6.8, -11],
  ],
  [
    [-12, 2.3],
    [-7.7, 2.3],
    [-7.7, -2.9],
    [-1.9, -2.9],
  ],
  [
    [-11, 6],
    [-7, 6],
    [-7, 3.2],
    [-4.2, 3.2],
    [-4.2, 0.4],
    [-1.5, 0.4],
  ],
  [
    [-10, 8],
    [-3.5, 8],
    [-3.5, 6.1],
    [1.7, 6.1],
    [1.7, 3.6],
  ],
  [
    [1.3, -2.9],
    [4.9, -2.9],
    [4.9, -6.8],
    [12, -6.8],
  ],
  [
    [1.3, -0.7],
    [6, -0.7],
    [6, -4.5],
    [12, -4.5],
  ],
  [
    [1.3, 1.4],
    [3.7, 1.4],
    [3.7, 4.2],
    [9, 4.2],
    [9, 1.1],
    [13, 1.1],
  ],
  [
    [2, 3.1],
    [5.7, 3.1],
    [5.7, 6.9],
    [11.2, 6.9],
  ],
  [
    [-3, -7.2],
    [1.5, -7.2],
    [1.5, -4.7],
    [7.2, -4.7],
    [7.2, -10],
  ],
  [
    [-5, 10],
    [-1.5, 10],
    [-1.5, 7.6],
    [4.2, 7.6],
    [4.2, 5.3],
  ],
]

const floorTiles: Ground[] = [
  [-7, -3],
  [-6, -3],
  [-3, 5],
  [-2, 5],
  [-6, 7],
  [2, -5],
  [3, -5],
  [6, -3],
  [5, 2],
  [6, 2],
  [2, 6],
  [-1, -7],
  [0, -7],
  [-8, 1],
]
const grid = Array.from({ length: 35 }, (_, i) => i - 17)

function WallBoundary() {
  // A wide, upright policy appliance, not a rotatable 3D model. Each face
  // has its own depth and warm Soup tones rather than a borrowed cube design.
  const u0 = -1.2,
    u1 = 0.9,
    v0 = -2.9,
    v1 = 2.9,
    h = 162
  const tileColumns = 7
  const tileRows = 4
  return (
    <g className="wall-boundary">
      <polygon
        className="wall-ground-pad"
        points={polygon(
          [-1.58, -3.28],
          [1.28, -3.28],
          [1.28, 3.28],
          [-1.58, 3.28],
        )}
      />
      <polygon
        className="wall-block-side"
        points={polygon([u0, v1], [u1, v1], [u1, v1, h], [u0, v1, h])}
      />
      <polygon
        className="wall-block-front"
        points={polygon([u1, v0], [u1, v1], [u1, v1, h], [u1, v0, h])}
      />
      <polygon
        className="wall-block-top"
        points={polygon([u0, v0, h], [u1, v0, h], [u1, v1, h], [u0, v1, h])}
      />
      <polygon
        className="wall-top-inset"
        points={polygon(
          [u0 + 0.14, v0 + 0.14, h],
          [u1 - 0.14, v0 + 0.14, h],
          [u1 - 0.14, v1 - 0.14, h],
          [u0 + 0.14, v1 - 0.14, h],
        )}
      />
      <g transform="translate(474 136) matrix(1 .5 -1 .5 0 0) translate(-19 -19) scale(2.35)">
        <path d={PIXEL_ICONS.shield} className="wall-top-mark" />
      </g>
      {/* Individual policy cells on the wide face. A dark channel breaks up
          the brass tiles, and the green cell marks the illustrated exit. */}
      {Array.from({ length: tileRows * tileColumns }, (_, index) => {
        const col = index % tileColumns,
          row = Math.floor(index / tileColumns)
        const v = v0 + 0.24 + col * 0.76,
          z = 17 + row * 32
        const state =
          index === 1
            ? 'pass'
            : index === 19 || index === 12 || index === 23
              ? 'dark'
              : (col + row) % 3 === 0
                ? 'mid'
                : 'bright'
        const points = polygon(
          [u1 + 0.01, v, z],
          [u1 + 0.01, v + 0.65, z],
          [u1 + 0.01, v + 0.65, z + 27],
          [u1 + 0.01, v, z + 27],
        )
        const signal = [15, 8, 1, 19].indexOf(index)
        return (
          <g key={index}>
            <polygon
              className="wall-policy-cell"
              data-state={state}
              points={points}
            />
            {signal !== -1 && (
              <polygon
                className="wall-policy-flash"
                data-signal={
                  index === 1 ? 'allow' : index === 19 ? 'block' : 'inspect'
                }
                points={points}
                style={
                  { '--wall-delay': `${520 + signal * 180}ms` } as CSSProperties
                }
              />
            )}
          </g>
        )
      })}
      <g
        className="wall-side-type"
        transform="translate(328 199) matrix(1 .5 0 1 0 0)"
      >
        <text x="0" y="0">
          SOUP
        </text>
        <text x="0" y="17">
          WALL
        </text>
        <path d="M0 34h50M0 40h37M0 46h44" className="wall-side-rule" />
        <rect
          x="0"
          y="58"
          width="6"
          height="6"
          className="wall-side-indicator"
        />
        <rect
          x="10"
          y="58"
          width="6"
          height="6"
          className="wall-side-indicator"
          opacity=".45"
        />
      </g>
      <polyline
        className="wall-edge"
        points={polygon([u0, v1], [u0, v1, h], [u1, v1, h], [u1, v0, h])}
      />
    </g>
  )
}

function Outcome({
  outcome,
  point,
}: {
  outcome: 'allow' | 'block'
  point: Ground
}) {
  const [x, y] = project(point)
  return (
    <g
      className="wall-outcome"
      data-outcome={outcome}
      transform={`translate(${x} ${y})`}
    >
      <path className="wall-outcome-pad" d="M0-15 30 0 0 15-30 0Z" />
      <path className="wall-outcome-inner" d="M0-9 18 0 0 9-18 0Z" />
      <g transform="translate(-9 -14) scale(1.125)">
        <path
          d={outcome === 'allow' ? PIXEL_ICONS.check : PIXEL_ICONS.close}
          fill="currentColor"
        />
      </g>
      <rect
        className="wall-outcome-tag"
        x="-35"
        y="22"
        width="70"
        height="24"
      />
      <text textAnchor="middle" x="0" y="38">
        {outcome === 'allow' ? 'ALLOW' : 'BLOCK'}
      </text>
    </g>
  )
}

export function WallTrafficScene() {
  const motionRef = useInViewMotion(0.42)
  return (
    <div
      className="wall-traffic-scene"
      ref={motionRef}
      role="img"
      aria-label="Illustrative policy boundary: allowed requests pass through, blocked requests stop."
    >
      <svg
        className="wall-traffic-art"
        viewBox="0 0 960 430"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
        aria-hidden="true"
      >
        <g className="wall-floor-grid" fill="none">
          {grid.map((i) => (
            <path
              key={i}
              d={`${route([
                [i, -18],
                [i, 18],
              ])} ${route([
                [-18, i],
                [18, i],
              ])}`}
            />
          ))}
        </g>
        <g className="wall-floor-tiles">
          {floorTiles.map(([u, v]) => (
            <polygon
              key={`${u}:${v}`}
              points={polygon([u, v], [u + 1, v], [u + 1, v + 1], [u, v + 1])}
            />
          ))}
        </g>
        <g className="wall-ambient-traces">
          {ambientTraces.map((points, i) => (
            <g key={i}>
              <path d={route(points)} />
              {i % 2 === 0 && (
                <g
                  className="wall-ambient-packet"
                  style={
                    {
                      offsetPath: `path("${route(points)}")`,
                      '--wall-delay': `${i * 90}ms`,
                    } as CSSProperties
                  }
                >
                  <rect x="-2" y="-2" width="4" height="4" />
                </g>
              )}
              {points.slice(1, -1).map((point, j) => {
                const [x, y] = project(point)
                return (
                  <rect
                    key={j}
                    x={x - 1.5}
                    y={y - 1.5}
                    width="3"
                    height="3"
                    transform={`rotate(27 ${x} ${y})`}
                  />
                )
              })}
            </g>
          ))}
        </g>
        {traffic.map(({ outcome, points }) => (
          <g key={outcome} className="wall-flow" data-outcome={outcome}>
            <path className="wall-route-shadow" d={route(points)} />
            <path
              className="wall-route"
              data-outcome={outcome}
              d={route(points)}
            />
            {[0.19, 0.43, 0.68].map((position, i) => (
              <g
                className="wall-still-packet"
                key={i}
                style={{
                  offsetPath: `path("${route(points)}")`,
                  offsetDistance: `${position * 100}%`,
                }}
              >
                <path d="M0-4 8 0 0 4-8 0Z" />
              </g>
            ))}
            {[0, 1, 2].map((i) => (
              <g
                key={i}
                className="wall-packet"
                data-outcome={outcome}
                style={
                  {
                    offsetPath: `path("${route(points)}")`,
                    '--wall-delay': `${i * 160 + (outcome === 'block' ? 90 : 0)}ms`,
                  } as CSSProperties
                }
              >
                <path className="wall-packet-halo" d="M0-7 14 0 0 7-14 0Z" />
                <path d="M0-4.5 9 0 0 4.5-9 0Z" />
              </g>
            ))}
          </g>
        ))}
        <WallBoundary />
        {traffic.map(({ outcome, points }) => (
          <Outcome
            key={outcome}
            outcome={outcome}
            point={points[points.length - 1]}
          />
        ))}
      </svg>
    </div>
  )
}
