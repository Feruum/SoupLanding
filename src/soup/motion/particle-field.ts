import { advanceParticle } from './particle-motion'
import type { ParticleMotion, ParticlePointer } from './particle-motion'

export type ParticlePoint = { x: number; y: number }

export type ParticleGroup<T extends ParticlePoint> = {
  points: readonly T[]
  restPath: string
  path: SVGPathElement
}

type ActiveParticle<T> = ParticleMotion & { point: T; homePath: string }
type Group<T extends ParticlePoint> = ParticleGroup<T> & {
  bounds: [number, number, number, number]
  lastPath: string
}

type FieldOptions<T extends ParticlePoint> = {
  surface: HTMLElement
  stateElement?: HTMLElement
  coordinates: SVGGraphicsElement
  groups: readonly ParticleGroup<T>[]
  drawPoint: (point: T, x?: number, y?: number) => string
  radius: (width: number) => number
  capturePointer?: boolean
  stateKey?: string
  pressedKey?: string
}

/**
 * One event-driven spring field for SVG artwork. Only nearby spatial groups
 * acquire particle state; static paths don't get rebuilt on every frame.
 */
export function attachParticleField<T extends ParticlePoint>({
  surface,
  stateElement = surface,
  coordinates,
  groups: inputs,
  drawPoint,
  radius,
  capturePointer = true,
  stateKey = 'particleState',
  pressedKey = 'particlePressed',
}: FieldOptions<T>) {
  const groups: Group<T>[] = inputs.map((group) => {
    const bounds: Group<T>['bounds'] = [
      Infinity,
      Infinity,
      -Infinity,
      -Infinity,
    ]
    for (const { x, y } of group.points) {
      bounds[0] = Math.min(bounds[0], x)
      bounds[1] = Math.min(bounds[1], y)
      bounds[2] = Math.max(bounds[2], x)
      bounds[3] = Math.max(bounds[3], y)
    }
    return { ...group, bounds, lastPath: group.restPath }
  })
  const active = new Map<Group<T>, ActiveParticle<T>[]>()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  let pointer: ParticlePointer | null = null
  let captured: number | null = null
  let visible = true
  let frame = 0
  let lastTime = 0

  const setState = (state: 'idle' | 'moving' | 'dispersed') => {
    stateElement.dataset[stateKey] = state
  }
  function writePath(group: Group<T>, next: string) {
    if (next === group.lastPath) return
    group.path.setAttribute('d', next)
    group.lastPath = next
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    lastTime = 0
  }

  function releaseCapture() {
    const id = captured
    captured = null
    if (capturePointer && id !== null && surface.hasPointerCapture(id))
      surface.releasePointerCapture(id)
  }

  function reset() {
    stop()
    releaseCapture()
    pointer = null
    for (const group of active.keys()) writePath(group, group.restPath)
    active.clear()
    setState('idle')
    delete stateElement.dataset[pressedKey]
  }

  function intersects(group: Group<T>, target: ParticlePointer) {
    const [left, top, right, bottom] = group.bounds
    const dx = Math.max(left - target.x, 0, target.x - right)
    const dy = Math.max(top - target.y, 0, target.y - bottom)
    return dx * dx + dy * dy < target.radius ** 2
  }

  function tick(time: number) {
    frame = 0
    if (!visible || document.hidden || motion.matches) {
      reset()
      return
    }
    const dt = lastTime
      ? Math.max(0.25, Math.min(2, (time - lastTime) / (1000 / 60)))
      : 1
    lastTime = time
    let moving = false
    for (const [group, particles] of active) {
      const target = pointer && intersects(group, pointer) ? pointer : null
      let groupMoving = false
      const fragments = particles.map((particle) => {
        if (advanceParticle(particle, target, dt)) groupMoving = true
        const x = Math.round(particle.x * 4) / 4
        const y = Math.round(particle.y * 4) / 4
        return x === particle.homeX && y === particle.homeY
          ? particle.homePath
          : drawPoint(particle.point, x, y)
      })
      if (!groupMoving && !target) {
        writePath(group, group.restPath)
        active.delete(group)
      } else writePath(group, fragments.join(''))
      if (groupMoving) moving = true
    }
    if (moving) frame = requestAnimationFrame(tick)
    else {
      lastTime = 0
      setState(active.size && pointer ? 'dispersed' : 'idle')
    }
  }

  function wake() {
    if (!visible || document.hidden || motion.matches || !active.size || frame)
      return
    setState('moving')
    frame = requestAnimationFrame(tick)
  }

  function aim(event: PointerEvent) {
    if (!visible || document.hidden || motion.matches) return
    const matrix = coordinates.getScreenCTM()
    if (!matrix) return
    const scale = Math.hypot(matrix.a, matrix.b)
    if (!scale) return
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse(),
    )
    const brush = radius(surface.clientWidth) / scale
    pointer = {
      x: point.x,
      y: point.y,
      radius: brush,
      strength: brush * (captured === event.pointerId ? 1.15 : 0.64),
    }
    for (const group of groups) {
      if (!active.has(group) && intersects(group, pointer)) {
        active.set(
          group,
          group.points.map((point) => ({
            point,
            homeX: point.x,
            homeY: point.y,
            x: point.x,
            y: point.y,
            vx: 0,
            vy: 0,
            homePath: drawPoint(point),
          })),
        )
      }
    }
    wake()
  }

  function clear() {
    pointer = null
    delete stateElement.dataset[pressedKey]
    wake()
  }

  function down(event: PointerEvent) {
    if (
      motion.matches ||
      !event.isPrimary ||
      event.button !== 0 ||
      captured !== null
    )
      return
    captured = event.pointerId
    // Project backgrounds observe gestures without ever taking ownership
    // away from a button, diagram, or other foreground control.
    if (capturePointer) surface.setPointerCapture(event.pointerId)
    stateElement.dataset[pressedKey] = 'true'
    aim(event)
  }

  function move(event: PointerEvent) {
    if (!event.isPrimary || (captured !== null && event.pointerId !== captured))
      return
    if (captured === event.pointerId || event.pointerType !== 'touch')
      aim(event)
  }

  function up(event: PointerEvent) {
    if (captured !== event.pointerId) return
    releaseCapture()
    delete stateElement.dataset[pressedKey]
    const bounds = surface.getBoundingClientRect()
    if (
      event.pointerType === 'mouse' &&
      event.clientX >= bounds.left &&
      event.clientX <= bounds.right &&
      event.clientY >= bounds.top &&
      event.clientY <= bounds.bottom
    )
      aim(event)
    else clear()
  }

  function cancel(event: PointerEvent) {
    if (captured !== event.pointerId) return
    releaseCapture()
    clear()
  }

  function leave() {
    if (capturePointer && captured !== null) return
    releaseCapture()
    clear()
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (!visible) reset()
  })
  observer.observe(stateElement)
  const onVisibility = () => {
    if (document.hidden) reset()
  }
  surface.addEventListener('pointerdown', down, { passive: true })
  surface.addEventListener('pointermove', move, { passive: true })
  surface.addEventListener('pointerup', up)
  surface.addEventListener('pointercancel', cancel)
  surface.addEventListener('lostpointercapture', cancel)
  surface.addEventListener('pointerleave', leave)
  document.addEventListener('visibilitychange', onVisibility)
  motion.addEventListener('change', reset)
  return () => {
    observer.disconnect()
    surface.removeEventListener('pointerdown', down)
    surface.removeEventListener('pointermove', move)
    surface.removeEventListener('pointerup', up)
    surface.removeEventListener('pointercancel', cancel)
    surface.removeEventListener('lostpointercapture', cancel)
    surface.removeEventListener('pointerleave', leave)
    document.removeEventListener('visibilitychange', onVisibility)
    motion.removeEventListener('change', reset)
    reset()
  }
}
