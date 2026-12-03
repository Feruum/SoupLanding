import {
  animate,
  motion,
  useMotionValue,
  useScroll,
  useTransform,
} from 'motion/react'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type {
  CSSProperties,
  KeyboardEvent,
  MouseEvent,
  PointerEvent,
} from 'react'
import {
  artSize,
  asciiArtwork,
  asciiGlyphs,
  asciiGlyphPath,
  brandMarkLayers,
  logoTiles,
  logoTileSize,
} from './about-editorial'
import type { AsciiKind } from './about-editorial'
import { attachWaveInteraction } from './about-wave-interaction'
import './AboutEditorial.css'
import { useLocale } from './locale'

const missionGlyphs = asciiGlyphs('mission')
const fields = {
  mission: missionGlyphs.map((glyph) => asciiGlyphPath(glyph)).join(''),
  ground: asciiArtwork('ground'),
  join: asciiArtwork('join'),
}

export function AboutAscii({
  kind,
  className,
}: {
  kind: AsciiKind
  className?: string
}) {
  const [width, height] = artSize[kind]
  return (
    <svg
      aria-hidden="true"
      className={className}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <path fill="currentColor" d={fields[kind]} />
    </svg>
  )
}

const reduceQuery = '(prefers-reduced-motion: reduce)'
function subscribeReduced(notify: () => void) {
  const media = matchMedia(reduceQuery)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}
const getReduced = () => matchMedia(reduceQuery).matches
const useReduced = () =>
  useSyncExternalStore(subscribeReduced, getReduced, () => true)

export function AboutMissionWave() {
  const wave = useRef<HTMLDivElement>(null)
  const glyphPath = useRef<SVGPathElement>(null)
  const reduced = useReduced()
  useEffect(() => {
    const surface = wave.current
    const path = glyphPath.current
    if (reduced || !surface || !path) return
    return attachWaveInteraction(surface, path, missionGlyphs, fields.mission)
  }, [reduced])
  const { scrollYProgress } = useScroll({
    target: wave,
    offset: ['start end', 'end 0.45'],
  })
  const transform = useTransform(
    scrollYProgress,
    [0, 0.75, 1],
    ['translateY(44px)', 'translateY(0px)', 'translateY(-12px)'],
  )
  const opacity = useTransform(scrollYProgress, [0, 0.68, 1], [0.12, 1, 1])
  return (
    <div
      ref={wave}
      aria-hidden="true"
      className="about-mission-wave"
      data-wave-state="idle"
    >
      <svg viewBox="0 0 1440 200" preserveAspectRatio="xMidYMid slice">
        <motion.path
          ref={glyphPath}
          key={reduced ? 'static' : 'scroll'}
          className="about-wave-glyphs"
          fill="currentColor"
          d={fields.mission}
          style={
            reduced ? { transform: 'none', opacity: 1 } : { transform, opacity }
          }
        />
      </svg>
    </div>
  )
}

const LOGO_SCALE = 11.8
const LOGO_LEFT = 280 - 10 * LOGO_SCALE
const LOGO_TOP = 163 - 10 * LOGO_SCALE

// The scroll transform and the tile loop stay on the original SVG. Direct
// manipulation drives a separate parent, so grabbing can interrupt a spring
// without restarting either of the existing animations.
function useEmblemDrag(reduced: boolean, onActivate: () => void) {
  const dx = useMotionValue(0)
  const dy = useMotionValue(0)
  const rotateY = useTransform(dx, (value) => value * 0.22)
  const rotateX = useTransform(dy, (value) => -value * 0.22)
  const x = useTransform(dx, (value) => value * 0.16)
  const y = useTransform(dy, (value) => value * 0.16)
  const [dragging, setDragging] = useState(false)
  const pointer = useRef<{
    id: number
    x: number
    y: number
    startX: number
    startY: number
    moved: boolean
  } | null>(null)
  const heldKeys = useRef(new Set<string>())
  const suppressClick = useRef(false)

  function stop() {
    dx.stop()
    dy.stop()
  }
  function resist(value: number) {
    const distance = Math.abs(value)
    return (
      Math.sign(value) *
      (distance <= 115 ? distance : 115 + 40 * Math.tanh((distance - 115) / 80))
    )
  }
  function springHome() {
    setDragging(false)
    if (reduced) {
      stop()
      dx.set(0)
      dy.set(0)
      return
    }
    const velocity = (value: number) => Math.max(-700, Math.min(700, value))
    const spring = {
      type: 'spring' as const,
      stiffness: 270,
      damping: 25,
      mass: 0.8,
    }
    animate(dx, 0, { ...spring, velocity: velocity(dx.getVelocity()) })
    animate(dy, 0, { ...spring, velocity: velocity(dy.getVelocity()) })
  }
  useEffect(
    () => () => {
      dx.stop()
      dy.stop()
    },
    [dx, dy],
  )
  useEffect(() => {
    if (!reduced) return
    dx.stop()
    dy.stop()
    dx.set(0)
    dy.set(0)
  }, [reduced, dx, dy])

  function onPointerDown(event: PointerEvent<HTMLButtonElement>) {
    if (!event.isPrimary || event.button !== 0 || pointer.current) return
    // Native focus on a touch can scroll the page. Keyboard focus remains
    // available through Tab, while the captured pointer steers the emblem.
    event.preventDefault()
    stop()
    heldKeys.current.clear()
    suppressClick.current = false
    pointer.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      startX: dx.get(),
      startY: dy.get(),
      moved: false,
    }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }
  function onPointerMove(event: PointerEvent<HTMLButtonElement>) {
    const origin = pointer.current
    if (!origin || origin.id !== event.pointerId) return
    const offsetX = event.clientX - origin.x
    const offsetY = event.clientY - origin.y
    if (Math.hypot(offsetX, offsetY) > 4) origin.moved = true
    dx.set(resist(origin.startX + offsetX))
    dy.set(resist(origin.startY + offsetY))
  }
  function finishPointer(event: PointerEvent<HTMLButtonElement>) {
    const origin = pointer.current
    if (!origin || origin.id !== event.pointerId) return
    suppressClick.current = origin.moved || event.type !== 'pointerup'
    pointer.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId))
      event.currentTarget.releasePointerCapture(event.pointerId)
    if (suppressClick.current) springHome()
    else setDragging(false)
  }
  function onClick(event: MouseEvent<HTMLButtonElement>) {
    const ignore = suppressClick.current && event.detail !== 0
    suppressClick.current = false
    if (ignore || pointer.current) return
    stop()
    if (reduced) {
      const tilted = Math.abs(dx.get()) > 1
      dx.set(tilted ? 0 : 58)
      dy.set(tilted ? 0 : -24)
      return
    }
    // Keep the logo itself as the play/pause affordance, with the original
    // tilt feedback on a tap or keyboard activation.
    onActivate()
    animate(dy, -24, { type: 'spring', stiffness: 340, damping: 22 })
    animate(dx, 58, {
      type: 'spring',
      stiffness: 340,
      damping: 22,
      onComplete: () => {
        if (!pointer.current && !heldKeys.current.size) springHome()
      },
    })
  }
  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (pointer.current) return
    const offsets: Record<string, [number, number]> = {
      ArrowLeft: [-30, 0],
      ArrowRight: [30, 0],
      ArrowUp: [0, -30],
      ArrowDown: [0, 30],
    }
    if (event.key === 'Escape') {
      heldKeys.current.clear()
      springHome()
      return
    }
    const offset = offsets[event.key]
    if (!offset) return
    event.preventDefault()
    stop()
    heldKeys.current.add(event.key)
    setDragging(true)
    dx.set(resist(dx.get() + offset[0]))
    dy.set(resist(dy.get() + offset[1]))
  }
  function onKeyUp(event: KeyboardEvent<HTMLButtonElement>) {
    if (!heldKeys.current.delete(event.key)) return
    event.preventDefault()
    if (!heldKeys.current.size) springHome()
  }
  function onBlur() {
    if (heldKeys.current.size) {
      heldKeys.current.clear()
      springHome()
    }
  }
  return {
    style: { x, y, rotateX, rotateY, transformPerspective: 720 },
    dragging,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: finishPointer,
      onPointerCancel: finishPointer,
      onLostPointerCapture: finishPointer,
      onClick,
      onKeyDown,
      onKeyUp,
      onBlur,
    },
  }
}

export function AboutEmblem() {
  const { tr } = useLocale()
  const stage = useRef<HTMLElement>(null)
  const reduced = useReduced()
  const [paused, setPaused] = useState(false)
  const drag = useEmblemDrag(reduced, () => setPaused((value) => !value))
  const [visible, setVisible] = useState(true)
  const [pageVisible, setPageVisible] = useState(() => !document.hidden)
  const { scrollYProgress } = useScroll({
    target: stage,
    offset: ['start end', 'end start'],
  })
  const transform = useTransform(
    scrollYProgress,
    [0, 0.42, 1],
    [
      'translateY(10px) scale(1)',
      'translateY(0px) scale(1)',
      'translateY(-48px) scale(0.88)',
    ],
  )
  // A repeating brand moment, not an offscreen animation loop. The browser
  // pauses the per-tile CSS animations without starting them over.
  useEffect(() => {
    const element = stage.current
    if (!element) return
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.12 },
    )
    observer.observe(element)
    const onVisibility = () => setPageVisible(!document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])
  const playing =
    !reduced && !paused && visible && pageVisible && !drag.dragging
  return (
    <figure
      ref={stage}
      className="about-emblem"
      data-motion={reduced ? 'static' : 'scroll'}
      data-playing={playing}
      data-dragging={drag.dragging}
    >
      <AboutAscii kind="ground" className="about-emblem-ground" />
      <motion.div className="about-emblem-tilt" style={drag.style}>
        <motion.svg
          key={reduced ? 'static' : 'scroll'}
          aria-hidden="true"
          className="about-emblem-logo"
          viewBox="0 0 560 350"
          style={reduced ? { transform: 'none' } : { transform }}
        >
          <ellipse
            cx="280"
            cy="297"
            rx="110"
            ry="13"
            fill="#090605"
            opacity=".52"
          />
          {logoTiles.map((tile) => {
            const size = logoTileSize * LOGO_SCALE
            const x = LOGO_LEFT + tile.x * LOGO_SCALE
            const y = LOGO_TOP + tile.y * LOGO_SCALE
            const viewBox = `${tile.x} ${tile.y} ${logoTileSize} ${logoTileSize}`
            const style = {
              '--tile-x': `${tile.dx}px`,
              '--tile-y': `${tile.dy}px`,
              '--tile-turn': `${tile.turn}deg`,
              '--tile-fold-x': `${tile.foldX}px`,
              '--tile-fold-y': `${tile.foldY}px`,
              '--tile-fold-turn': `${tile.foldTurn}deg`,
              '--tile-delay': `${tile.delay}ms`,
              transformOrigin: `${x + size / 2}px ${y + size / 2}px`,
            } as CSSProperties
            return (
              <g
                className="about-logo-tile"
                data-tile={tile.id}
                key={tile.id}
                style={style}
              >
                <svg
                  x={x + 4}
                  y={y + 6}
                  width={size}
                  height={size}
                  viewBox={viewBox}
                  overflow="hidden"
                >
                  <path d={brandMarkLayers[0].path} fill="#542719" />
                </svg>
                <svg
                  x={x}
                  y={y}
                  width={size}
                  height={size}
                  viewBox={viewBox}
                  overflow="hidden"
                >
                  {brandMarkLayers.map((layer) => (
                    <path key={layer.fill} d={layer.path} fill={layer.fill} />
                  ))}
                </svg>
              </g>
            )
          })}
          <g className="about-logo-complete">
            <svg
              x={LOGO_LEFT + 4}
              y={LOGO_TOP + 6}
              width={20 * LOGO_SCALE}
              height={20 * LOGO_SCALE}
              viewBox="0 0 20 20"
            >
              <path d={brandMarkLayers[0].path} fill="#542719" />
            </svg>
            <svg
              x={LOGO_LEFT}
              y={LOGO_TOP}
              width={20 * LOGO_SCALE}
              height={20 * LOGO_SCALE}
              viewBox="0 0 20 20"
            >
              {brandMarkLayers.map((layer) => (
                <path key={layer.fill} d={layer.path} fill={layer.fill} />
              ))}
            </svg>
          </g>
        </motion.svg>
      </motion.div>
      <button
        type="button"
        className="about-emblem-drag"
        aria-label={tr(
          reduced
            ? 'Rotate Soup logo'
            : paused
              ? 'Play logo animation'
              : 'Pause logo animation',
        )}
        title={tr(
          reduced
            ? 'Drag or use arrow keys to rotate'
            : 'Click to play or pause; drag or use arrow keys to rotate',
        )}
        {...drag.handlers}
      />
    </figure>
  )
}
