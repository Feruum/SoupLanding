import { useRef, useState } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import { heroScene } from './product-hero'
import { projectHref, statusLabel } from './model'
import type { Project } from './model'
import {
  buildCore,
  buildModule,
  isoPoint,
  moduleLayouts,
  voxelFaces,
} from './about-ecosystem'
import type { ModuleKind, Voxel } from './about-ecosystem'
import './AboutEcosystem.css'

const ease = [0.23, 1, 0.32, 1] as const
const icons: Record<ModuleKind, PixelIconName> = {
  terminal: 'terminal',
  layers: 'layers',
  shield: 'shield',
  workspace: 'monitor',
}
const sceneBoxes = Object.fromEntries(
  (Object.keys(moduleLayouts) as ModuleKind[]).map((kind) => [
    kind,
    buildModule(kind),
  ]),
) as Record<ModuleKind, Voxel[]>
const moduleDescriptions: Record<ModuleKind, string> = {
  terminal:
    'Train an open model from your examples and produce a small, reusable adapter.',
  layers:
    'Train with a smaller GPU by keeping just the active layer in device memory.',
  shield:
    'Apply local policies to AI agents and keep a record of their decisions.',
  workspace: 'Teach, check and run models in a local desktop workbench.',
}
const coreBoxes = buildCore()
const board: Voxel[] = [
  { x: -74, y: -74, z: 0, w: 148, d: 148, h: 3.8, material: 'base' },
  { x: -71, y: -71, z: 3.8, w: 142, d: 142, h: 0.2, material: 'dark' },
]
const coords = (x: number, y: number, z: number) => isoPoint(x, y, z).join(' ')
const segment = (a: [number, number], b: [number, number], z = 4.1) =>
  `M${coords(a[0], a[1], z)} L${coords(b[0], b[1], z)}`

function Voxels({ boxes }: { boxes: Voxel[] }) {
  return (
    <g aria-hidden="true">
      {boxes.map((box, index) => (
        <g key={index} className={'iso-voxel material-' + box.material}>
          {voxelFaces(box).map((face) => (
            <polygon
              key={face.shade}
              className={'iso-face face-' + face.shade}
              points={face.points}
            />
          ))}
        </g>
      ))}
    </g>
  )
}

function Module({
  kind,
  index,
  active,
  reduced,
  progress,
  onPreview,
  onLeave,
  onSelect,
}: {
  kind: ModuleKind
  index: number
  active: boolean
  reduced: boolean
  progress: MotionValue<number>
  onPreview: () => void
  onLeave: () => void
  onSelect: () => void
}) {
  const layout = moduleLayouts[kind]
  const x = useTransform(
    progress,
    [0, 0.36, 0.76, 1],
    [layout.offsetX, 0, 0, layout.offsetX * 0.85],
  )
  const y = useTransform(
    progress,
    [0, 0.36, 0.76, 1],
    [layout.offsetY, 0, 0, layout.offsetY * 0.85],
  )
  return (
    <motion.g
      data-module={kind}
      data-tone={kind}
      className="iso-module"
      data-active={active}
      style={reduced ? undefined : { x, y }}
      onPointerEnter={onPreview}
      onPointerLeave={onLeave}
      onClick={onSelect}
    >
      <motion.g
        className="iso-module-body"
        initial={
          reduced ? false : { x: layout.offsetX, y: layout.offsetY, opacity: 0 }
        }
        animate={{ x: 0, y: 0, opacity: 1 }}
        transition={{
          duration: reduced ? 0 : 0.78,
          delay: reduced ? 0 : 0.12 + index * 0.09,
          ease,
        }}
      >
        <Voxels boxes={sceneBoxes[kind]} />
        <polygon
          className="iso-hit"
          points={
            voxelFaces({
              x: layout.x - 18,
              y: layout.y - 18,
              z: 4,
              w: 36,
              d: 36,
              h: 0.1,
              material: 'accent',
            })[2].points
          }
        />
      </motion.g>
    </motion.g>
  )
}

export default function AboutEcosystem({ projects }: { projects: Project[] }) {
  const target = useRef<HTMLDivElement>(null)
  const reduced = !!useReducedMotion()
  const { scrollYProgress } = useScroll({
    target,
    offset: ['start end', 'end start'],
  })
  const modules = (Object.keys(moduleLayouts) as ModuleKind[]).flatMap(
    (kind) => {
      const project = projects.find((p) => heroScene(p).kind === kind)
      return project ? [{ kind, project }] : []
    },
  )
  const [selected, setSelected] = useState<ModuleKind | null>(null)
  const [hovered, setHovered] = useState<ModuleKind | null>(null)
  const current = modules.find((m) => m.kind === (hovered ?? selected))
  const rear = modules.filter(
    (m) => m.kind === 'terminal' || m.kind === 'layers',
  )
  const near = modules.filter(
    (m) => m.kind === 'shield' || m.kind === 'workspace',
  )
  function renderModule(item: { kind: ModuleKind; project: Project }) {
    return (
      <Module
        key={item.kind}
        kind={item.kind}
        index={modules.indexOf(item)}
        active={current?.kind === item.kind}
        progress={scrollYProgress}
        reduced={reduced}
        onPreview={() => setHovered(item.kind)}
        onLeave={() => setHovered(null)}
        onSelect={() => {
          setSelected(item.kind)
          setHovered(null)
        }}
      />
    )
  }
  return (
    <section
      className="about-ecosystem-stage"
      aria-label="Soup ecosystem"
      ref={target}
    >
      <div className="ecosystem-stage-heading">
        <div>
          <span className="meta-label">SYSTEM MAP</span>
          <strong>
            One local AI ecosystem<span>.</span>
          </strong>
        </div>
      </div>
      <div className="ecosystem-board" onPointerLeave={() => setHovered(null)}>
        <svg
          className="ecosystem-board-svg"
          viewBox="0 0 860 490"
          role="img"
          aria-label="Isometric conceptual map of Soup projects around a local AI processor"
        >
          <defs>
            <pattern
              id="soup-board-pixels"
              width="9"
              height="9"
              patternUnits="userSpaceOnUse"
            >
              <rect width="1" height="1" fill="currentColor" opacity=".23" />
            </pattern>
            <clipPath id="soup-board-mask">
              <polygon points={voxelFaces(board[1])[2].points} />
            </clipPath>
          </defs>
          <g className="iso-board-ground">
            <polygon
              points={
                voxelFaces({
                  x: -74,
                  y: -74,
                  z: -8,
                  w: 148,
                  d: 148,
                  h: 0.3,
                  material: 'base',
                })[2].points
              }
              className="iso-ground-shadow"
            />
            <Voxels boxes={board} />
            <g clipPath="url(#soup-board-mask)" className="iso-board-grid">
              <rect
                x="40"
                y="85"
                width="780"
                height="390"
                fill="url(#soup-board-pixels)"
              />
              {Array.from({ length: 19 }, (_, i) => -72 + i * 8).map((v) => (
                <g key={v}>
                  <path d={segment([v, -72], [v, 72])} />
                  <path d={segment([-72, v], [72, v])} />
                </g>
              ))}
            </g>
            <polygon
              points={
                voxelFaces({
                  x: -69,
                  y: -69,
                  z: 4,
                  w: 138,
                  d: 138,
                  h: 0.15,
                  material: 'base',
                })[2].points
              }
              className="iso-board-inset"
            />
            {modules.map(({ kind }, index) => {
              const l = moduleLayouts[kind],
                lateral = l.x === 0
              return (
                <g
                  key={kind}
                  data-tone={kind}
                  className="iso-trace-group"
                  data-active={current?.kind === kind}
                >
                  {[-5, 0, 5].map((offset, i) => {
                    const start: [number, number] = lateral
                      ? [offset, Math.sign(l.y) * 22]
                      : [Math.sign(l.x) * 22, offset]
                    const end: [number, number] = lateral
                      ? [offset, l.y - Math.sign(l.y) * 15]
                      : [l.x - Math.sign(l.x) * 15, offset]
                    return (
                      <motion.path
                        key={offset}
                        className="iso-trace"
                        d={segment(start, end, 4.35)}
                        initial={reduced ? false : { pathLength: 0 }}
                        animate={{ pathLength: 1 }}
                        transition={{
                          duration: reduced ? 0 : 0.55,
                          delay: reduced ? 0 : 0.25 + index * 0.08 + i * 0.06,
                        }}
                      />
                    )
                  })}
                </g>
              )
            })}
            {[-69, 69].flatMap((x) =>
              [-69, 69].map((y) => (
                <g key={`${x}/${y}`}>
                  <Voxels
                    boxes={[
                      {
                        x: x - 2,
                        y: y - 2,
                        z: 4,
                        w: 4,
                        d: 4,
                        h: 1.3,
                        material: 'metal',
                      },
                    ]}
                  />
                </g>
              )),
            )}
          </g>
          {rear.map(renderModule)}
          <motion.g
            data-tone="terminal"
            className="iso-core"
            initial={reduced ? false : { y: 18, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ duration: reduced ? 0 : 0.75, ease }}
          >
            <Voxels boxes={coreBoxes} />
          </motion.g>
          {near.map(renderModule)}
          <g className="iso-labels" aria-hidden="true">
            {modules.map(({ kind }) => {
              const l = moduleLayouts[kind],
                [px, py] = isoPoint(
                  l.x,
                  l.y,
                  kind === 'shield' ? 43 : kind === 'layers' ? 40 : 33,
                )
              const left = kind === 'terminal' || kind === 'shield'
              const front = kind === 'shield' || kind === 'workspace'
              const endX = left ? 76 : 784
              const endY = front ? 410 : 105
              return (
                <g key={kind} data-tone={kind}>
                  <path
                    d={`M${px} ${py} L${left ? px - 60 : px + 60} ${endY} H${endX}`}
                  />
                  <rect x={endX - 2} y={endY - 2} width="4" height="4" />
                  <text
                    x={left ? 82 : 778}
                    y={endY - 10}
                    textAnchor={left ? 'start' : 'end'}
                  >
                    {l.label.toUpperCase()}
                  </text>
                </g>
              )
            })}
          </g>
        </svg>
        <div className="ecosystem-board-note">Conceptual ecosystem map</div>
      </div>
      <div
        className="ecosystem-module-info"
        data-tone={current?.kind ?? 'terminal'}
      >
        {current ? (
          <>
            <div className="module-info-identity">
              <PixelIcon name={icons[current.kind]} size={26} />
              <div>
                <strong>{current.project.name}</strong>
                <span>{statusLabel(current.project.status)}</span>
              </div>
            </div>
            <p>{moduleDescriptions[current.kind]}</p>
            <a href={projectHref(current.project.id)}>
              Explore <PixelIcon name="arrowUpRight" size={14} />
            </a>
          </>
        ) : (
          <>
            <div className="module-info-identity">
              <PixelIcon name="chip" size={26} />
              <div>
                <strong>Local AI</strong>
                <span>YOUR HARDWARE</span>
              </div>
            </div>
            <p>
              From training and memory management to local inference and
              protection.
            </p>
            <span className="module-info-hint">
              Select a module <PixelIcon name="arrowDown" size={14} />
            </span>
          </>
        )}
      </div>
      <div
        className="ecosystem-module-controls"
        role="group"
        aria-label="Explore projects"
      >
        {modules.map(({ kind, project }) => (
          <button
            key={kind}
            type="button"
            data-tone={kind}
            aria-pressed={selected === kind}
            data-highlight={current?.kind === kind}
            onPointerEnter={() => setHovered(kind)}
            onPointerLeave={() => setHovered(null)}
            onFocus={() => setHovered(kind)}
            onBlur={() => setHovered(null)}
            onClick={() => {
              setSelected((previous) => (previous === kind ? null : kind))
              setHovered(null)
            }}
          >
            <PixelIcon name={icons[kind]} size={18} />
            <span className="ecosystem-control-name">{project.name}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
