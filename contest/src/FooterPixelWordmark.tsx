import { useEffect, useRef } from 'react'
import {
  createParticles,
  advanceParticle,
  particleOffset,
} from './footer-particles'
import type { FooterParticle, ParticlePointer } from './footer-particles'
import './FooterPixelWordmark.css'

/** A local, on-demand canvas: no per-pixel React nodes or frame state. */
export default function FooterPixelWordmark({ name }: { name: string }) {
  const surfaceRef = useRef<HTMLButtonElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const surface = surfaceRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!surface || !canvas || !ctx) return
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let visible = false
    let disposed = false
    let frame = 0
    let lastTime = 0
    let pointer: ParticlePointer | null = null
    let pressed = false
    let moved = false
    let startX = 0,
      startY = 0
    let particles: FooterParticle[] = []
    let tones: FooterParticle[][] = []
    let palette = ['#713c2b', '#c0512d', '#e9a180']
    let width = 0,
      height = 0,
      spacing = 5,
      dot = 3
    let dpr = 1
    let revealed = false
    let needsResize = true

    const readPalette = () => {
      const style = getComputedStyle(document.documentElement)
      palette = ['--t-field-mid', '--t-field-lit', '--t-field-hover'].map(
        (token, i) => style.getPropertyValue(token).trim() || palette[i],
      )
    }
    const paint = () => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, width, height)
      tones.forEach((group, tone) => {
        ctx.fillStyle = palette[tone]
        for (const particle of group) {
          const x = Math.round((particle.x - dot / 2) * dpr) / dpr
          const y = Math.round((particle.y - dot / 2) * dpr) / dpr
          ctx.fillRect(x, y, dot, dot)
        }
      })
      if (surface.dataset.painted !== 'true') surface.dataset.painted = 'true'
    }
    const stop = () => {
      if (frame) cancelAnimationFrame(frame)
      frame = 0
      lastTime = 0
    }
    const snap = () => {
      for (const particle of particles) {
        const [dx, dy] = particleOffset(particle.homeX, particle.homeY, pointer)
        particle.x = particle.homeX + dx
        particle.y = particle.homeY + dy
        particle.vx = particle.vy = 0
      }
      paint()
      surface.dataset.state = pointer ? 'dispersed' : 'idle'
    }
    const tick = (time: number) => {
      frame = 0
      if (!visible || document.hidden || disposed) return
      const dt = lastTime ? Math.min(32, time - lastTime) / (1000 / 60) : 1
      lastTime = time
      let moving = false
      for (const particle of particles) {
        if (advanceParticle(particle, pointer, dt)) moving = true
      }
      paint()
      if (moving) frame = requestAnimationFrame(tick)
      else {
        lastTime = 0
        surface.dataset.state = pointer ? 'dispersed' : 'idle'
      }
    }
    const wake = () => {
      if (!visible || document.hidden || !particles.length || disposed) return
      if (motion.matches) {
        stop()
        snap()
        return
      }
      if (!frame) {
        surface.dataset.state = 'moving'
        frame = requestAnimationFrame(tick)
      }
    }
    const rebuild = () => {
      if (!visible || disposed) {
        needsResize = true
        return
      }
      const size = surface.getBoundingClientRect()
      const w = Math.floor(size.width),
        h = Math.floor(size.height)
      if (w < 1 || h < 1) return
      if (!needsResize && w === width && h === height) return
      stop()
      needsResize = false
      width = w
      height = h
      dpr = Math.min(2, window.devicePixelRatio || 1)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      // Sample a real typographic silhouette into square particles. The mask is
      // in CSS pixels; the visible canvas alone is device-pixel scaled.
      const mask = document.createElement('canvas')
      mask.width = width
      mask.height = height
      const ink = mask.getContext('2d', { willReadFrequently: true })
      if (!ink) return
      const fontFamily =
        getComputedStyle(document.documentElement)
          .getPropertyValue('--font-sans')
          .trim() || 'sans-serif'
      ink.font = `700 100px ${fontFamily}`
      const sample = ink.measureText(name)
      const sampleHeight =
        sample.actualBoundingBoxAscent + sample.actualBoundingBoxDescent || 100
      const fontSize = Math.max(
        1,
        Math.min(
          ((width * 0.82) / Math.max(1, sample.width)) * 100,
          ((height * 0.66) / sampleHeight) * 100,
          490,
        ),
      )
      ink.font = `700 ${fontSize}px ${fontFamily}`
      ink.textAlign = 'center'
      ink.textBaseline = 'alphabetic'
      const metrics = ink.measureText(name)
      const baseline =
        height / 2 +
        (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2
      ink.fillStyle = '#fff'
      ink.fillText(name, width / 2, baseline)
      spacing = Math.max(
        3,
        Math.ceil(Math.sqrt((width * height * 0.23) / 7000)),
      )
      dot = Math.max(1.5, Math.round(spacing * 0.58 * dpr) / dpr)
      particles = createParticles(
        ink.getImageData(0, 0, width, height).data,
        width,
        height,
        spacing,
      )
      surface.dataset.particleCount = String(particles.length)
      tones = [[], [], []]
      for (const particle of particles) tones[particle.tone].push(particle)
      pointer = null
      readPalette()
      const assemble = !revealed && !motion.matches
      revealed = true
      if (assemble) {
        for (const particle of particles) {
          const seed =
            Math.sin(particle.homeX * 12.9898 + particle.homeY * 78.233) *
            43758.5453
          const random = seed - Math.floor(seed)
          particle.x += (random - 0.5) * Math.min(240, width * 0.34)
          particle.y += (1 - random) * Math.min(95, height * 0.22)
        }
      }
      if (particles.length) paint()
      surface.dataset.state = assemble ? 'moving' : 'idle'
      if (assemble) wake()
    }
    const aim = (event: PointerEvent) => {
      if (!particles.length) return
      const box = surface.getBoundingClientRect()
      const radius = Math.max(48, Math.min(150, width * 0.14))
      pointer = {
        x: event.clientX - box.left,
        y: event.clientY - box.top,
        radius,
        strength: radius * (pressed ? 0.94 : 0.52),
      }
      wake()
    }
    const clear = () => {
      pointer = null
      pressed = false
      wake()
    }
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return
      pressed = true
      moved = false
      startX = event.clientX
      startY = event.clientY
      surface.setPointerCapture(event.pointerId)
      aim(event)
    }
    const move = (event: PointerEvent) => {
      if (
        pressed &&
        Math.hypot(event.clientX - startX, event.clientY - startY) > 7
      )
        moved = true
      if (
        pressed ||
        event.pointerType === 'mouse' ||
        event.pointerType === 'pen'
      )
        aim(event)
    }
    const up = (event: PointerEvent) => {
      pressed = false
      if (surface.hasPointerCapture(event.pointerId))
        surface.releasePointerCapture(event.pointerId)
      if (event.pointerType !== 'mouse') clear()
      else aim(event)
    }
    const burstAt = (x: number, y: number, keyboard = false) => {
      if (!particles.length) return
      const radius = Math.max(
        70,
        Math.min(keyboard ? 320 : 190, width * (keyboard ? 0.34 : 0.22)),
      )
      if (motion.matches) {
        pointer = pointer ? null : { x, y, radius, strength: radius * 0.75 }
        wake()
        return
      }
      for (const particle of particles) {
        const [dx, dy] = particleOffset(particle.x, particle.y, {
          x,
          y,
          radius,
          strength: 27,
        })
        particle.vx += dx
        particle.vy += dy
      }
      wake()
    }
    const burst = (event: MouseEvent) => {
      if (moved && event.detail !== 0) {
        moved = false
        return
      }
      const box = surface.getBoundingClientRect()
      if (event.detail === 0) burstAt(width / 2, height / 2, true)
      else burstAt(event.clientX - box.left, event.clientY - box.top)
    }
    const keyboard = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return
      event.preventDefault()
      if (!event.repeat) burstAt(width / 2, height / 2, true)
    }
    const leave = () => {
      if (!pressed) clear()
    }
    const resize = new ResizeObserver(() => {
      const box = surface.getBoundingClientRect()
      if (Math.floor(box.width) === width && Math.floor(box.height) === height)
        return
      needsResize = true
      rebuild()
    })
    resize.observe(surface)
    const observe = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting
        if (visible) {
          if (needsResize || !particles.length) rebuild()
          else wake()
        } else {
          pointer = null
          pressed = false
          stop()
          if (particles.length) snap()
        }
      },
      { threshold: 0.08 },
    )
    observe.observe(surface)
    const theme = () => {
      readPalette()
      if (visible && particles.length) paint()
    }
    const visibility = () => {
      if (document.hidden) stop()
      else if (visible) wake()
    }
    const preference = () => {
      stop()
      pointer = null
      if (particles.length) snap()
    }
    const themeObserver = new MutationObserver(theme)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    void document.fonts.ready.then(() => {
      if (!disposed) {
        needsResize = true
        rebuild()
      }
    })
    surface.addEventListener('pointerdown', down)
    surface.addEventListener('pointermove', move)
    surface.addEventListener('pointerup', up)
    surface.addEventListener('pointerleave', leave)
    surface.addEventListener('pointercancel', clear)
    surface.addEventListener('click', burst)
    surface.addEventListener('keydown', keyboard)
    motion.addEventListener('change', preference)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      disposed = true
      stop()
      observe.disconnect()
      resize.disconnect()
      themeObserver.disconnect()
      surface.removeEventListener('pointerdown', down)
      surface.removeEventListener('pointermove', move)
      surface.removeEventListener('pointerup', up)
      surface.removeEventListener('pointerleave', leave)
      surface.removeEventListener('pointercancel', clear)
      surface.removeEventListener('click', burst)
      surface.removeEventListener('keydown', keyboard)
      motion.removeEventListener('change', preference)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [name])

  return (
    <div className="footer-pixel-wordmark">
      <button
        type="button"
        className="footer-pixel-interaction"
        ref={surfaceRef}
        aria-label={`${name}: scatter the pixel lettering by dragging, hovering or activating this button`}
      >
        <span className="footer-pixel-fallback" aria-hidden="true">
          {name}
        </span>
        <canvas ref={canvasRef} aria-hidden="true" />
        <span className="footer-pixel-hint" aria-hidden="true">
          DRAG / HOVER TO MOVE PIXELS<span>↗</span>
        </span>
      </button>
    </div>
  )
}
