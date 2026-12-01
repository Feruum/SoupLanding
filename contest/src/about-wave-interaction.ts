import { asciiGlyphPath } from './about-editorial'
import type { AsciiGlyph } from './about-editorial'
import { advanceParticle } from './footer-particles'
import type { ParticleMotion, ParticlePointer } from './footer-particles'

type WaveParticle = ParticleMotion & { glyph: AsciiGlyph; homePath: string }

/**
 * Keep the original single SVG path, including its scroll transform. Only
 * its geometry changes while someone brushes the field or it settles.
 */
export function attachWaveInteraction(
  surface: HTMLDivElement,
  path: SVGPathElement,
  glyphs: readonly AsciiGlyph[],
  restPath: string,
) {
  let particles: WaveParticle[] | undefined
  let pointer: ParticlePointer | null = null
  let captured: number | null = null
  let visible = true
  let frame = 0
  let lastTime = 0
  let lastPath = restPath

  function writePath(next: string) {
    if (next === lastPath) return
    path.setAttribute('d', next)
    lastPath = next
  }

  function stop() {
    if (frame) cancelAnimationFrame(frame)
    frame = 0
    lastTime = 0
  }

  function releaseCapture() {
    const id = captured
    captured = null
    if (id !== null && surface.hasPointerCapture(id))
      surface.releasePointerCapture(id)
  }

  function reset() {
    stop()
    releaseCapture()
    pointer = null
    particles = undefined
    writePath(restPath)
    surface.dataset.waveState = 'idle'
    delete surface.dataset.wavePressed
  }

  function tick(time: number) {
    frame = 0
    if (!visible || document.hidden || !particles) {
      reset()
      return
    }
    const dt = lastTime
      ? Math.max(0.25, Math.min(2, (time - lastTime) / (1000 / 60)))
      : 1
    lastTime = time
    let moving = false
    const fragments = particles.map((particle) => {
      if (advanceParticle(particle, pointer, dt)) moving = true
      // Quantize only the moving coordinates; original paths stay byte-exact.
      const x = Math.round(particle.x * 4) / 4
      const y = Math.round(particle.y * 4) / 4
      return x === particle.homeX && y === particle.homeY
        ? particle.homePath
        : asciiGlyphPath(particle.glyph, x, y)
    })
    if (moving) {
      writePath(fragments.join(''))
      frame = requestAnimationFrame(tick)
    } else {
      writePath(pointer ? fragments.join('') : restPath)
      lastTime = 0
      surface.dataset.waveState = pointer ? 'dispersed' : 'idle'
      if (!pointer) particles = undefined
    }
  }

  function wake() {
    if (!visible || document.hidden || !particles || frame) return
    surface.dataset.waveState = 'moving'
    frame = requestAnimationFrame(tick)
  }

  function aim(event: PointerEvent) {
    if (!visible || document.hidden) return
    // Invert the actual SVG transform rather than approximating the cropped
    // mobile viewBox or the scroll-linked path position.
    const matrix = path.getScreenCTM()
    if (!matrix) return
    const scale = Math.hypot(matrix.a, matrix.b)
    if (!scale) return
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      matrix.inverse(),
    )
    const radius =
      Math.max(58, Math.min(116, surface.clientWidth * 0.18)) / scale
    pointer = {
      x: point.x,
      y: point.y,
      radius,
      strength: radius * (captured === event.pointerId ? 1.15 : 0.64),
    }
    particles ??= glyphs.map((glyph) => ({
      glyph,
      homeX: glyph.x,
      homeY: glyph.y,
      x: glyph.x,
      y: glyph.y,
      vx: 0,
      vy: 0,
      homePath: asciiGlyphPath(glyph),
    }))
    wake()
  }

  function clear() {
    pointer = null
    delete surface.dataset.wavePressed
    wake()
  }

  function down(event: PointerEvent) {
    if (!event.isPrimary || event.button !== 0 || captured !== null) return
    captured = event.pointerId
    surface.setPointerCapture(event.pointerId)
    surface.dataset.wavePressed = 'true'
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
    delete surface.dataset.wavePressed
    const bounds = surface.getBoundingClientRect()
    if (
      event.pointerType === 'mouse' &&
      event.clientX >= bounds.left &&
      event.clientX <= bounds.right &&
      event.clientY >= bounds.top &&
      event.clientY <= bounds.bottom
    ) {
      aim(event)
    } else clear()
  }

  function cancel(event: PointerEvent) {
    if (captured !== event.pointerId) return
    releaseCapture()
    clear()
  }

  function leave() {
    if (captured === null) clear()
  }

  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (!visible) reset()
  })
  observer.observe(surface)
  const onVisibility = () => {
    if (document.hidden) reset()
  }
  surface.addEventListener('pointerdown', down)
  surface.addEventListener('pointermove', move)
  surface.addEventListener('pointerup', up)
  surface.addEventListener('pointercancel', cancel)
  surface.addEventListener('lostpointercapture', cancel)
  surface.addEventListener('pointerleave', leave)
  document.addEventListener('visibilitychange', onVisibility)
  return () => {
    observer.disconnect()
    surface.removeEventListener('pointerdown', down)
    surface.removeEventListener('pointermove', move)
    surface.removeEventListener('pointerup', up)
    surface.removeEventListener('pointercancel', cancel)
    surface.removeEventListener('lostpointercapture', cancel)
    surface.removeEventListener('pointerleave', leave)
    document.removeEventListener('visibilitychange', onVisibility)
    reset()
  }
}
