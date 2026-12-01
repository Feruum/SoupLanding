import { useEffect, useMemo, useRef, useState } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import {
  createVoxelModel,
  voxelSurface,
  projectVoxelSurface,
  moduleDefinitions,
  openingOffsets,
  interpolateOffsets,
  defaultMemoryCamera,
  memoryAnnotations,
} from './voxel-model'
import type { VoxelKind, Offsets } from './voxel-model'
import './VoxelProjectVisual.css'

const initialCamera = defaultMemoryCamera
type Drag = {
  id: number
  x: number
  y: number
  yaw: number
  pitch: number
  part?: string
  moved?: boolean
}
const partAt = (target: EventTarget | null) =>
  target instanceof Element
    ? (target.closest('[data-voxel-part]')?.getAttribute('data-voxel-part') ??
      undefined)
    : undefined

export default function VoxelProjectVisual({ kind }: { kind: VoxelKind }) {
  const modules = moduleDefinitions[kind]
  const [camera, setCamera] = useState(initialCamera)
  const [openPart, setOpenPart] = useState<string | null>(null)
  const step = modules.findIndex((module) => module.id === openPart)
  const [hoverPart, setHoverPart] = useState<string>()
  const [offsets, setOffsets] = useState<Offsets>({})
  const offsetRef = useRef<Offsets>({})
  const drag = useRef<Drag | undefined>(undefined)
  const root = useRef<HTMLDivElement>(null)
  const model = useMemo(() => createVoxelModel(kind, step), [kind, step])
  const surface = useMemo(() => voxelSurface(model), [model])
  const faces = useMemo(
    () =>
      projectVoxelSurface(model, surface, camera.yaw, camera.pitch, offsets),
    [model, surface, camera, offsets],
  )
  // Transfer actual frozen-weight geometry to the single reusable VRAM slot.
  useEffect(() => {
    const from = offsetRef.current
    const to = openingOffsets(kind, openPart, step)
    if (!Object.keys(from).length && !Object.keys(to).length) return
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    let disposed = false
    const commit = (value: Offsets) => {
      offsetRef.current = value
      setOffsets(value)
    }
    const finish = () => {
      cancelAnimationFrame(frame)
      if (!disposed) commit(to)
    }
    if (media.matches) {
      finish()
      return
    }
    const start = performance.now()
    const tick = (now: number) => {
      if (disposed) return
      const p = Math.min(
        1,
        (now - start) /
          (Object.keys(from).some(
            (key) => !to[key] && from[key].some(Boolean),
          ) && Object.keys(to).length
            ? 1000
            : 580),
      )
      if (p >= 1) {
        finish()
        return
      }
      commit(interpolateOffsets(from, to, p))
      frame = requestAnimationFrame(tick)
    }
    const change = () => {
      if (media.matches) finish()
    }
    const visibility = () => {
      if (document.hidden) finish()
    }
    frame = requestAnimationFrame(tick)
    media.addEventListener('change', change)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      media.removeEventListener('change', change)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [kind, openPart, step])
  function togglePart(id: string) {
    if (!modules.some((m) => m.id === id)) return
    if (openPart === id) {
      setOpenPart(null)
      return
    }
    setOpenPart(id)
  }
  function closePart() {
    if (openPart)
      root.current
        ?.querySelector<HTMLButtonElement>(`[data-module-button="${openPart}"]`)
        ?.focus({ preventScroll: true })
    setOpenPart(null)
  }
  const { labels: memoryLabels, arrow } = useMemo(
    () => memoryAnnotations(faces, openPart),
    [faces, openPart],
  )
  const activeModule = modules[step]
  const activeOffset = openPart ? offsets[openPart] : undefined
  const finalOffset = openPart
    ? openingOffsets(kind, openPart, step)[openPart]
    : undefined
  const arrived =
    !!activeOffset &&
    !!finalOffset &&
    activeOffset.every((value, index) => value === finalOffset[index])
  const transferring = Object.values(offsets).some((offset) =>
    offset.some(Boolean),
  )
  const instruction = activeModule
    ? arrived
      ? `${activeModule.label} in VRAM`
      : `Moving ${activeModule.label} into VRAM`
    : transferring
      ? 'Returning weights to RAM'
      : 'Choose a layer to move it into VRAM'
  return (
    <div
      ref={root}
      className="voxel-project"
      data-model={kind}
      data-step={step}
      data-yaw={camera.yaw.toFixed(3)}
      data-open-part={openPart ?? ''}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && openPart) closePart()
      }}
    >
      <div className="voxel-header">
        <span>
          <i /> ILLUSTRATIVE MODEL
        </span>
        <span>RAM → VRAM</span>
      </div>
      <div
        className="voxel-stage"
        onPointerDown={(event) => {
          if (event.button !== 0) return
          drag.current = {
            id: event.pointerId,
            x: event.clientX,
            y: event.clientY,
            yaw: camera.yaw,
            pitch: camera.pitch,
            part: partAt(event.target),
          }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={(event) => {
          const start = drag.current
          if (!start || start.id !== event.pointerId) {
            setHoverPart(partAt(event.target))
            return
          }
          const dx = event.clientX - start.x,
            dy = event.clientY - start.y
          if (Math.hypot(dx, dy) < 7) return
          start.moved = true
          setHoverPart(undefined)
          setCamera({
            yaw: start.yaw + dx * 0.009,
            pitch:
              event.pointerType === 'touch'
                ? start.pitch
                : Math.max(0.18, Math.min(1.15, start.pitch - dy * 0.008)),
          })
        }}
        onPointerLeave={() => setHoverPart(undefined)}
        onPointerUp={(event) => {
          const start = drag.current
          drag.current = undefined
          if (
            start &&
            start.id === event.pointerId &&
            !start.moved &&
            Math.hypot(event.clientX - start.x, event.clientY - start.y) < 7 &&
            start.part
          )
            togglePart(start.part)
        }}
        onLostPointerCapture={() => {
          drag.current = undefined
        }}
        onPointerCancel={() => {
          drag.current = undefined
        }}
      >
        <svg
          viewBox="0 0 640 514"
          role="img"
          aria-label="Illustrative memory residency: select a model layer to transfer its weights from RAM to a reusable VRAM buffer."
        >
          {arrow && (
            <g className="voxel-transfer-arrow" aria-hidden="true">
              <path
                d={`M${arrow.startX} ${arrow.y}H${arrow.endX}`}
                strokeDasharray="5 4"
              />
              <path
                d={`M${arrow.endX - arrow.direction * 9} ${arrow.y - 6}L${arrow.endX} ${arrow.y}L${arrow.endX - arrow.direction * 9} ${arrow.y + 6}`}
              />
            </g>
          )}
          <g className="voxel-geometry">
            {faces.map((face) => (
              <polygon
                key={face.key}
                className="voxel-face"
                data-material={face.material}
                data-light={face.light}
                data-voxel-part={face.part === 'gpu' ? undefined : face.part}
                data-highlighted={
                  face.part === openPart || face.part === hoverPart
                    ? 'true'
                    : undefined
                }
                points={face.points}
              />
            ))}
          </g>
          <g className="voxel-memory-labels" aria-hidden="true">
            {memoryLabels.map((memory) => (
              <g
                key={memory.id}
                data-memory={memory.id}
                transform={`translate(${memory.x} ${memory.y})`}
              >
                <rect x="-47" y="-12" width="94" height="24" />
                <text textAnchor="middle" dominantBaseline="central">
                  {memory.label}
                </text>
              </g>
            ))}
          </g>
        </svg>
      </div>
      <div className="voxel-instruction" role="status">
        <span>
          <PixelIcon name={activeModule ? 'layers' : 'chip'} size={16} />
          {instruction}
        </span>
        <small>Drag to rotate</small>
      </div>
      <div className="voxel-controls">
        <div
          className="voxel-module-picker"
          role="group"
          aria-label="Transfer model layer to or from VRAM"
        >
          {modules.map((module) => (
            <button
              key={module.id}
              type="button"
              data-module-button={module.id}
              aria-pressed={module.id === openPart}
              onClick={() => togglePart(module.id)}
              onPointerEnter={() => setHoverPart(module.id)}
              onPointerLeave={() => setHoverPart(undefined)}
            >
              {module.label}
              <b aria-hidden="true">{module.id === openPart ? '←' : '→'}</b>
            </button>
          ))}
        </div>
        <div
          className="voxel-camera-buttons"
          role="group"
          aria-label="Model orientation"
        >
          <button
            type="button"
            aria-label="Rotate model left"
            title="Rotate left"
            onClick={() =>
              setCamera((c) => ({ ...c, yaw: c.yaw - Math.PI / 4 }))
            }
          >
            <span className="reverse-arrow">
              <PixelIcon name="arrowRight" />
            </span>
          </button>
          <button
            type="button"
            aria-label="Reset model view"
            title="Reset view"
            onClick={() => {
              setCamera(initialCamera)
              setOpenPart(null)
            }}
          >
            <PixelIcon name="chip" />
          </button>
          <button
            type="button"
            aria-label="Rotate model right"
            title="Rotate right"
            onClick={() =>
              setCamera((c) => ({ ...c, yaw: c.yaw + Math.PI / 4 }))
            }
          >
            <PixelIcon name="arrowRight" />
          </button>
        </div>
      </div>
    </div>
  )
}
