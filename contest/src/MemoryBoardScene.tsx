import type { CSSProperties } from 'react'
import type { productSnapshot } from './product-snapshot'
import { useInViewMotion } from './motion'
import './MemoryBoardScene.css'

type MemorySnapshot = Extract<
  NonNullable<ReturnType<typeof productSnapshot>>,
  { kind: 'layers' }
>
type Point = readonly [number, number, number?]
type Ground = readonly [number, number]

// The memory and reusable GPU slot share a single projected circuit board.
function project([u, v, z = 0]: Point): readonly [number, number] {
  return [480 + (u - v) * 40, 253 + (u + v) * 20 - z]
}
function polygon(...points: Point[]) {
  return points.map((point) => project(point).join(',')).join(' ')
}
function plane(u0: number, u1: number, v0: number, v1: number, z = 0) {
  return polygon([u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z])
}
function route(points: readonly Ground[], z = 0) {
  return points
    .map(([u, v], i) => `${i ? 'L' : 'M'}${project([u, v, z]).join(' ')}`)
    .join(' ')
}

function Prism({
  u0,
  u1,
  v0,
  v1,
  z0,
  z1,
  className,
}: {
  u0: number
  u1: number
  v0: number
  v1: number
  z0: number
  z1: number
  className: string
}) {
  return (
    <g className={className}>
      <polygon
        className="layer-prism-side"
        points={polygon([u0, v1, z0], [u1, v1, z0], [u1, v1, z1], [u0, v1, z1])}
      />
      <polygon
        className="layer-prism-front"
        points={polygon([u1, v0, z0], [u1, v1, z0], [u1, v1, z1], [u1, v0, z1])}
      />
      <polygon className="layer-prism-top" points={plane(u0, u1, v0, v1, z1)} />
    </g>
  )
}

const boardZ = 11
const grid = Array.from({ length: 33 }, (_, i) => i - 16)
const traces: Ground[][] = [
  [
    [-13, -2.4],
    [-7, -2.4],
    [-7, -5.4],
    [-2.3, -5.4],
    [-2.3, -11],
  ],
  [
    [-13, 2],
    [-8, 2],
    [-8, -0.8],
    [-5, -0.8],
    [-5, 1.8],
  ],
  [
    [-11, 5.6],
    [-6.5, 5.6],
    [-6.5, 3.2],
    [-4.1, 3.2],
    [-4.1, 2.15],
  ],
  [
    [-0.2, -2.15],
    [-0.2, -3.7],
    [5.2, -3.7],
    [5.2, -6],
    [12, -6],
  ],
  [
    [4.1, -1.6],
    [5.6, -1.6],
    [5.6, -3.5],
    [12, -3.5],
  ],
  [
    [4.1, 1.6],
    [7, 1.6],
    [7, 4.5],
    [12, 4.5],
  ],
  [
    [0.8, 2.15],
    [0.8, 4.6],
    [4.7, 4.6],
    [4.7, 7.3],
  ],
  [
    [-10, 8],
    [-4.5, 8],
    [-4.5, 6],
    [0.4, 6],
    [0.4, 4.8],
  ],
]
const boardTraces: Ground[][] = [
  [
    [-3.75, -1.9],
    [-0.35, -1.9],
    [-0.35, -1.55],
    [0.55, -1.55],
  ],
  [
    [-3.75, 1.68],
    [-0.42, 1.68],
    [-0.42, 1.25],
    [0.55, 1.25],
  ],
  [
    [0.55, -1.82],
    [3.65, -1.82],
    [3.65, -0.9],
  ],
  [
    [3.65, 0.3],
    [3.65, 1.7],
    [0.8, 1.7],
  ],
  [
    [-0.48, -1.18],
    [-0.2, -1.18],
    [-0.2, -0.62],
    [0.55, -0.62],
  ],
  [
    [-0.48, 0.92],
    [0.1, 0.92],
    [0.1, 1.26],
    [0.55, 1.26],
  ],
]
const slotLayout = (index: number, count: number) => {
  const pitch = 3.25 / count,
    gap = Math.min(0.1, pitch * 0.22),
    v = -1.65 + index * pitch + gap / 2
  return { v, end: v + pitch - gap, center: v + (pitch - gap) / 2 }
}

function RamBank({ snapshot }: { snapshot: MemorySnapshot }) {
  return (
    <g className="layer-bank" data-memory="ram">
      {snapshot.layers.map((layer, index) => {
        const { v, end, center } = slotLayout(index, snapshot.layers.length)
        const [x, y] = project([-3.78, center, boardZ + 7])
        const slotTop = boardZ + 8
        return (
          <g
            key={layer.id}
            className="layer-slot"
            data-resident={layer.resident}
            data-layer={layer.id}
          >
            {layer.resident ? (
              <>
                <polygon
                  className="layer-empty-slot"
                  points={plane(-3.55, -0.78, v, end, boardZ + 0.5)}
                />
                <polygon
                  className="layer-ram-flash"
                  points={plane(-3.55, -0.78, v, end, boardZ + 0.8)}
                />
              </>
            ) : (
              <Prism
                u0={-3.55}
                u1={-0.78}
                v0={v}
                v1={end}
                z0={boardZ}
                z1={slotTop}
                className="layer-ram-module"
              />
            )}
            {Array.from({ length: 6 }, (_, cell) => {
              const u = -3.4 + cell * 0.405,
                inset = (end - v) * 0.2
              return (
                <polygon
                  key={cell}
                  className="layer-memory-cell"
                  data-lit={(cell + layer.index * 2) % 4 !== 0}
                  points={plane(
                    u,
                    u + 0.31,
                    v + inset,
                    end - inset,
                    layer.resident ? boardZ + 1 : slotTop + 0.25,
                  )}
                />
              )
            })}
            <text
              className="layer-slot-number"
              x={x}
              y={y + 4}
              textAnchor="end"
            >
              {layer.label.replace(/^Layer\s*/, '').slice(0, 4)}
            </text>
          </g>
        )
      })}
    </g>
  )
}

function GpuBank({ snapshot }: { snapshot: MemorySnapshot }) {
  const u0 = 0.83,
    u1 = 3.33,
    v0 = -1.34,
    v1 = 1.14,
    cap = boardZ + 13,
    tile = cap + 7
  return (
    <g
      className="layer-bank layer-vram"
      data-memory="vram"
      data-layer={snapshot.active.id}
    >
      <g className="layer-gpu-pins">
        {Array.from({ length: 7 }, (_, i) => {
          const u = u0 + 0.16 + i * 0.32,
            v = v0 + 0.14 + i * 0.32
          return (
            <g key={i}>
              <polygon points={plane(u, u + 0.15, v0 - 0.19, v0, boardZ + 1)} />
              <polygon points={plane(u, u + 0.15, v1, v1 + 0.19, boardZ + 1)} />
              <polygon points={plane(u0 - 0.2, u0, v, v + 0.15, boardZ + 1)} />
              <polygon points={plane(u1, u1 + 0.2, v, v + 0.15, boardZ + 1)} />
            </g>
          )
        })}
      </g>
      <Prism
        u0={u0}
        u1={u1}
        v0={v0}
        v1={v1}
        z0={boardZ}
        z1={cap}
        className="layer-gpu-prism"
      />
      <polygon
        className="layer-gpu-inset"
        points={plane(u0 + 0.14, u1 - 0.14, v0 + 0.14, v1 - 0.14, cap + 0.1)}
      />
      <Prism
        u0={u0 + 0.31}
        u1={u1 - 0.31}
        v0={v0 + 0.3}
        v1={v1 - 0.3}
        z0={cap}
        z1={tile}
        className="layer-active-tile"
      />
      <polygon
        className="layer-gpu-flash"
        points={plane(u0 + 0.31, u1 - 0.31, v0 + 0.3, v1 - 0.3, tile + 0.1)}
      />
      {Array.from({ length: 36 }, (_, index) => {
        const u = u0 + 0.43 + (index % 6) * 0.278,
          v = v0 + 0.42 + Math.floor(index / 6) * 0.278
        const points = plane(u, u + 0.23, v, v + 0.23, tile + 0.2)
        return (
          <g key={index}>
            <polygon
              className="layer-active-cell"
              data-lit={(index * 7 + snapshot.active.index * 3) % 5 !== 0}
              points={points}
            />
            <polygon
              className="layer-gpu-cell-signal"
              points={points}
              style={
                {
                  '--layer-cell-delay': `${750 + Math.floor(index / 6) * 65 + (index % 6) * 35}ms`,
                } as CSSProperties
              }
            />
          </g>
        )
      })}
    </g>
  )
}

function Tag({
  title,
  value,
  x,
  y,
  width,
  active = false,
}: {
  title: string
  value: string
  x: number
  y: number
  width: number
  active?: boolean
}) {
  const short = value.length > 19 ? `${value.slice(0, 18)}…` : value
  return (
    <g
      className="layer-tag"
      data-active={active}
      transform={`translate(${x} ${y})`}
    >
      <rect x={-width / 2} y="0" width={width} height="45" />
      <text className="layer-tag-title" x="0" y="16" textAnchor="middle">
        {title}
      </text>
      <text
        className={`layer-tag-value${active ? ' layer-active-label' : ''}`}
        x="0"
        y="35"
        textAnchor="middle"
      >
        {short}
      </text>
    </g>
  )
}

export function MemoryBoardScene({ snapshot }: { snapshot: MemorySnapshot }) {
  const motionRef = useInViewMotion(0.42)
  const { center } = slotLayout(snapshot.active.index, snapshot.layers.length)
  const transfer: Ground[] = [
    [-0.78, center],
    [-0.15, center],
    [-0.15, -0.1],
    [0.65, -0.1],
  ]
  // The transfer begins inside the selected, empty RAM slot and follows the
  // visible route into the GPU. The finished tile remains visible throughout.
  const packetRoute = route([[-3.25, center], ...transfer], boardZ + 2.5)
  const [arrowX, arrowY] = project([0.65, -0.1, boardZ + 2])
  const description = `Illustrative memory residency: ${snapshot.layers.length - 1} of ${snapshot.layers.length} layers remain in CPU RAM; ${snapshot.active.label} uses the one reusable GPU VRAM slot. ${snapshot.layers.map((layer) => `${layer.label}: ${layer.resident ? 'VRAM' : 'RAM'}`).join('; ')}.`
  return (
    <div
      className="memory-board-scene"
      ref={motionRef}
      role="img"
      aria-label={description}
    >
      <svg
        className="layer-isometric-art"
        viewBox="0 0 960 430"
        preserveAspectRatio="xMidYMid slice"
        focusable="false"
        aria-hidden="true"
      >
        <g className="layer-floor-grid" fill="none">
          {grid.map((i) => (
            <path
              key={i}
              d={`${route([
                [i, -17],
                [i, 17],
              ])} ${route([
                [-17, i],
                [17, i],
              ])}`}
            />
          ))}
        </g>
        <g className="layer-floor-traces" fill="none">
          {traces.map((points, i) => (
            <path key={i} d={route(points)} />
          ))}
        </g>
        <g className="layer-pcb">
          <polygon
            className="layer-ground-pad"
            points={plane(-4.3, 4.3, -2.35, 2.35)}
          />
          <Prism
            u0={-4.1}
            u1={4.1}
            v0={-2.15}
            v1={2.15}
            z0={0}
            z1={boardZ}
            className="layer-board-prism"
          />
          <polygon
            className="layer-board-inset"
            points={plane(-3.96, 3.96, -2.0, 2.0, boardZ + 0.1)}
          />
          <g className="layer-board-traces" fill="none">
            {boardTraces.map((points, i) => (
              <path key={i} d={route(points, boardZ + 0.2)} />
            ))}
          </g>
          {[-3.72, 3.72].flatMap((u) =>
            [-1.78, 1.78].map((v) => (
              <polygon
                key={`${u}:${v}`}
                className="layer-board-pad"
                points={plane(
                  u - 0.09,
                  u + 0.09,
                  v - 0.09,
                  v + 0.09,
                  boardZ + 0.2,
                )}
              />
            )),
          )}
          <RamBank snapshot={snapshot} />
          <path
            className="layer-bus-shadow"
            d={route(transfer, boardZ + 1.8)}
          />
          <path className="layer-bus" d={route(transfer, boardZ + 1.8)} />
          {transfer.slice(1, -1).map(([u, v], index) => (
            <polygon
              className="layer-bus-packet"
              key={index}
              points={plane(
                u - 0.075,
                u + 0.075,
                v - 0.075,
                v + 0.075,
                boardZ + 2,
              )}
            />
          ))}
          <path
            className="layer-bus-arrow"
            d="M-7 -4L0 0-7 4"
            transform={`translate(${arrowX} ${arrowY}) rotate(26.565)`}
          />
          {[0, 1, 2].map((i) => (
            <g
              key={i}
              className="layer-moving-packet"
              style={
                {
                  offsetPath: `path("${packetRoute}")`,
                  '--layer-delay': `${i * 210}ms`,
                } as CSSProperties
              }
            >
              <path className="layer-packet-halo" d="M0-10 19 0 0 10-19 0Z" />
              <path className="layer-packet-core" d="M0-6 11 0 0 6-11 0Z" />
              <path className="layer-packet-center" d="M0-3 5 0 0 3-5 0Z" />
            </g>
          ))}
          <GpuBank snapshot={snapshot} />
        </g>
        <path
          className="layer-tag-leader"
          d="M312 265L302 283V296 M651 317L665 335V344"
        />
        <Tag
          title="CPU / RAM"
          value={`${snapshot.layers.length - 1} / ${snapshot.layers.length} layers`}
          x={302}
          y={296}
          width={134}
        />
        <Tag
          title="GPU / VRAM · 1/1"
          value={snapshot.active.label}
          x={665}
          y={344}
          width={148}
          active
        />
      </svg>
    </div>
  )
}
