import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import type { PointerEvent as ReactPointerEvent } from 'react'
import { PixelIcon, PIXEL_ICONS } from '../../src/soup/PixelIcon'
import { OYU_GLYPH } from '../../src/soup/glyphs'
import {
  BLOCK,
  createWorld,
  createInventory,
  createPlayer,
  lookDirection,
  cameraEye,
  movePlayer,
  raycast,
  mine,
  place,
  spawnPlayer,
  collides,
} from './footer-sandbox'
import type { Block, World, Inventory, Player } from './footer-sandbox'
import { BLOCK_INFO, createWorldRenderer } from './SoupWorldRenderer'
import type { WorldRenderer } from './SoupWorldRenderer'
import './FooterSandbox.css'

const SAVE_KEY = 'soup-steppe-world-v2'
const defaultHotbar: Block[] = [
  BLOCK.terrain,
  BLOCK.soil,
  BLOCK.stone,
  BLOCK.cli,
  BLOCK.stream,
  BLOCK.wall,
  BLOCK.zero,
  BLOCK.felt,
  BLOCK.ornament,
]
type Game = {
  world: World
  bag: Inventory
  player: Player
  slots: Block[]
  slot: number
  mined: number
  placed: number
}
type Hud = {
  bag: Inventory
  slots: Block[]
  slot: number
  mined: number
  placed: number
  flying: boolean
}
function newGame(load = true): Game {
  const world = createWorld(),
    bag = createInventory()
  let slots = [...defaultHotbar]
  let mined = 0,
    placed = 0
  if (load)
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null')
      if (saved && Array.isArray(saved.edits))
        for (const entry of saved.edits) {
          if (!Array.isArray(entry) || entry.length !== 2) continue
          const [index, value] = entry
          if (
            Number.isInteger(index) &&
            index >= 0 &&
            index < world.blocks.length &&
            Number.isInteger(value) &&
            value >= 0 &&
            value <= BLOCK.snow
          ) {
            world.blocks[index] = value
            world.edits.set(index, value)
          }
        }
      if (
        Array.isArray(saved?.bag) &&
        saved.bag.length === bag.length &&
        saved.bag.every(
          (n: unknown) =>
            typeof n === 'number' &&
            Number.isSafeInteger(n) &&
            n >= 0 &&
            n < 100000,
        )
      )
        bag.splice(0, bag.length, ...saved.bag)
      if (
        Array.isArray(saved?.slots) &&
        saved.slots.length === defaultHotbar.length &&
        saved.slots.every(
          (value: unknown) =>
            typeof value === 'number' &&
            Number.isInteger(value) &&
            value > 0 &&
            value <= BLOCK.snow &&
            value !== BLOCK.bedrock,
        )
      )
        slots = [...saved.slots]
      mined =
        Number.isSafeInteger(saved?.mined) && saved.mined >= 0 ? saved.mined : 0
      placed =
        Number.isSafeInteger(saved?.placed) && saved.placed >= 0
          ? saved.placed
          : 0
    } catch {
      /* Local storage is optional. */
    }
  const player = createPlayer()
  if (collides(world, player.position)) {
    for (let y = 5; y < 24; y++) {
      const candidate = [32.5, y + 0.02, 53.5] as const
      if (!collides(world, [...candidate])) {
        player.position = [...candidate]
        break
      }
    }
  }
  return { world, bag, player, slots, slot: 3, mined, placed }
}
const hudOf = (game: Game): Hud => ({
  bag: [...game.bag],
  slots: [...game.slots],
  flying: game.player.flying,
  slot: game.slot,
  mined: game.mined,
  placed: game.placed,
})
function save(game: Game) {
  try {
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        edits: [...game.world.edits],
        bag: game.bag,
        slots: game.slots,
        mined: game.mined,
        placed: game.placed,
      }),
    )
  } catch {
    /* The game also works without storage. */
  }
}
const movementKeys = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'ShiftLeft',
  'ShiftRight',
])

export default function FooterSandbox({
  onUnavailable,
}: {
  onUnavailable: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const screen = useRef<HTMLDivElement>(null)
  const renderer = useRef<WorldRenderer | null>(null)
  const game = useRef<Game | null>(null)
  const keys = useRef(new Set<string>())
  const jumpQueued = useRef(false)
  const activeRef = useRef(false)
  const inventoryRef = useRef(false)
  const inventoryOpener = useRef<HTMLElement | null>(null)
  const restoreInventoryFocus = useRef(false)
  const inventoryDialog = useRef<HTMLElement>(null)
  const focusEntered = useRef(false)
  const [inventoryOpen, setInventoryOpen] = useState(false)
  const drag = useRef<{
    id: number
    x: number
    y: number
    button: number
    moved: boolean
  } | null>(null)
  const [active, setActive] = useState(false)
  const [ready, setReady] = useState(false)
  const [locked, setLocked] = useState(false)
  const [hud, setHud] = useState<Hud>({
    bag: createInventory(),
    slots: [...defaultHotbar],
    flying: false,
    slot: 3,
    mined: 0,
    placed: 0,
  })
  const [message, setMessage] = useState('Collect blocks, explore, build.')
  const draw = useCallback(() => {
    if (
      activeRef.current &&
      !document.hidden &&
      game.current &&
      renderer.current
    ) {
      const g = game.current
      const hit = raycast(
        g.world,
        cameraEye(g.player),
        lookDirection(g.player.yaw, g.player.pitch),
      )
      renderer.current.draw(g.player, hit)
    }
  }, [])
  const ensure = useCallback(() => {
    if (renderer.current) return true
    if (!canvas.current) return false
    try {
      const g = game.current ?? newGame()
      game.current = g
      renderer.current = createWorldRenderer(canvas.current, g.world)
      setHud(hudOf(g))
      setReady(true)
      return true
    } catch {
      onUnavailable()
      return false
    }
  }, [onUnavailable])
  const releaseControls = useCallback(() => {
    keys.current.clear()
    jumpQueued.current = false
    if (drag.current && canvas.current?.hasPointerCapture(drag.current.id))
      canvas.current.releasePointerCapture(drag.current.id)
    drag.current = null
    if (document.pointerLockElement === canvas.current)
      document.exitPointerLock()
    inventoryRef.current = false
    inventoryOpener.current = null
    restoreInventoryFocus.current = false
    setInventoryOpen(false)
    setLocked(false)
    const focused = document.activeElement
    if (focused instanceof HTMLElement && screen.current?.contains(focused))
      focused.blur()
  }, [])
  useEffect(() => {
    const element = screen.current
    const canvasElement = canvas.current
    if (!element) return
    let intersecting = false
    const sync = () => {
      const visible = intersecting && !document.hidden && ensure()
      activeRef.current = visible
      setActive(visible)
      if (visible) draw()
      else releaseControls()
    }
    const intersection = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting
      sync()
    })
    intersection.observe(element)
    const resize = new ResizeObserver(draw)
    resize.observe(element)
    const contextLost = (event: Event) => {
      event.preventDefault()
      onUnavailable()
    }
    canvasElement?.addEventListener('webglcontextlost', contextLost)
    document.addEventListener('visibilitychange', sync)
    return () => {
      intersection.disconnect()
      resize.disconnect()
      document.removeEventListener('visibilitychange', sync)
      canvasElement?.removeEventListener('webglcontextlost', contextLost)
      if (game.current) save(game.current)
      renderer.current?.dispose()
      renderer.current = null
      activeRef.current = false
      keys.current.clear()
      if (document.pointerLockElement === canvasElement)
        document.exitPointerLock()
    }
  }, [ensure, draw, releaseControls, onUnavailable])
  function requestLock() {
    if (
      !activeRef.current ||
      !canvas.current ||
      !matchMedia('(pointer: fine)').matches ||
      !canvas.current.requestPointerLock
    )
      return
    canvas.current.focus({ preventScroll: true })
    try {
      void Promise.resolve(canvas.current.requestPointerLock()).catch(() => {
        /* Drag-to-look remains available. */
      })
    } catch {
      /* Pointer lock may be disabled in an embedded browser. */
    }
  }
  const choose = useCallback((slot: number) => {
    const g = game.current
    if (!g) return
    g.slot = Math.max(0, Math.min(g.slots.length - 1, slot))
    setHud(hudOf(g))
  }, [])
  const dismissInventory = useCallback(() => {
    if (!inventoryRef.current) return
    inventoryRef.current = false
    inventoryOpener.current = null
    restoreInventoryFocus.current = false
    setInventoryOpen(false)
  }, [])
  const toggleInventory = useCallback((opener?: HTMLElement) => {
    const next = !inventoryRef.current
    if (next) {
      const focused = document.activeElement
      inventoryOpener.current =
        opener ??
        (focused instanceof HTMLElement && screen.current?.contains(focused)
          ? focused
          : canvas.current)
    } else restoreInventoryFocus.current = true
    inventoryRef.current = next
    setInventoryOpen(next)
    keys.current.clear()
    jumpQueued.current = false
    drag.current = null
    if (next && document.pointerLockElement === canvas.current)
      document.exitPointerLock()
  }, [])
  const toggleFly = useCallback(() => {
    const g = game.current
    if (!g) return
    g.player.flying = !g.player.flying
    g.player.vy = 0
    setHud(hudOf(g))
    setMessage(
      g.player.flying ? 'Flying · Space up, Shift down' : 'Flight disabled',
    )
  }, [])
  function assignBlock(block: Block) {
    const g = game.current
    if (!g) return
    g.slots[g.slot] = block
    setHud(hudOf(g))
    save(g)
  }
  const interact = useCallback(
    (action: 'mine' | 'place') => {
      const g = game.current
      if (!g || !activeRef.current || inventoryRef.current) return
      const hit = raycast(
        g.world,
        cameraEye(g.player),
        lookDirection(g.player.yaw, g.player.pitch),
        7,
      )
      if (!hit) {
        setMessage('Move closer to a block.')
        return
      }
      const changed =
        action === 'mine'
          ? mine(g.world, hit.block, g.bag)
          : place(
              g.world,
              hit.adjacent,
              g.slots[g.slot],
              g.bag,
              g.player.position,
            )
      if (!changed) {
        setMessage(
          action === 'mine'
            ? 'Foundation blocks cannot be mined.'
            : 'Choose an empty face or collect more of this material.',
        )
        return
      }
      if (action === 'mine') {
        g.mined++
        setMessage(`Collected ${BLOCK_INFO[hit.material].name}`)
      } else {
        g.placed++
        setMessage(`Placed ${BLOCK_INFO[g.slots[g.slot]].name}`)
      }
      renderer.current?.update(g.world)
      setHud(hudOf(g))
      save(g)
      draw()
    },
    [draw],
  )
  function reset() {
    if (!renderer.current) return
    const g = newGame(false)
    game.current = g
    renderer.current.update(g.world)
    setHud(hudOf(g))
    setMessage('World restored.')
    save(g)
    draw()
  }
  const rotate = useCallback((dx: number, dy: number) => {
    const p = game.current?.player
    if (!p) return
    p.yaw += dx * 0.0029
    p.pitch = Math.max(-1.48, Math.min(1.48, p.pitch - dy * 0.0029))
  }, [])
  useEffect(() => {
    if (!active) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (!activeRef.current) return
      const focused = document.activeElement
      if (inventoryRef.current) {
        // The inventory is an inline, non-modal dialog. Do not hijack keys
        // while focus is elsewhere on the page, and let Tab leave naturally.
        if (!inventoryDialog.current?.contains(focused)) {
          // Some browsers suppress focus events while their window is inactive.
          // Reconcile before native Tab navigation so it cannot enter the old panel.
          flushSync(dismissInventory)
          return
        }
        if (e.code === 'Escape') {
          e.preventDefault()
          toggleInventory()
          return
        }
      }
      const hasFocus = focused && screen.current?.contains(focused)
      if (!hasFocus && document.pointerLockElement !== canvas.current) return
      // Native keyboard activation of HUD buttons must remain available.
      if (
        focused instanceof HTMLButtonElement &&
        (e.code === 'Space' || e.code === 'Enter')
      )
        return
      if (e.code === 'Escape') {
        e.preventDefault()
        releaseControls()
        screen.current
          ?.closest('.footer-sandbox')
          ?.querySelector<HTMLButtonElement>('.world-exit')
          ?.focus({ preventScroll: true })
        return
      }
      if (e.code === 'KeyE' && !e.repeat) {
        e.preventDefault()
        toggleInventory()
        return
      }
      if (inventoryRef.current) {
        if (/^Digit[1-9]$/.test(e.code)) choose(Number(e.code.slice(-1)) - 1)
        return
      }
      if (e.code === 'KeyF' && !e.repeat) {
        toggleFly()
        return
      }
      if (movementKeys.has(e.code)) {
        e.preventDefault()
        keys.current.add(e.code)
        if (e.code === 'Space' && !e.repeat) jumpQueued.current = true
        return
      }
      if (/^Digit[1-9]$/.test(e.code)) {
        e.preventDefault()
        choose(Number(e.code.slice(-1)) - 1)
      }
      if (e.code === 'KeyQ' && !e.repeat) interact('mine')
      if (e.code === 'KeyP' && !e.repeat) interact('place')
      if (e.code === 'KeyR' && !e.repeat) {
        const p = game.current?.player
        if (p) {
          p.position = spawnPlayer()
          p.vy = 0
          p.yaw = 0
          p.pitch = 0.045
        }
      }
    }
    const onKeyUp = (e: KeyboardEvent) => keys.current.delete(e.code)
    const onMouse = (e: MouseEvent) => {
      if (
        !inventoryRef.current &&
        document.pointerLockElement === canvas.current
      )
        rotate(e.movementX, e.movementY)
    }
    const onLock = () => {
      const captured = document.pointerLockElement === canvas.current
      setLocked(captured)
      keys.current.clear()
      jumpQueued.current = false
      if (captured && !inventoryRef.current)
        canvas.current?.focus({ preventScroll: true })
    }
    const onWheel = (e: WheelEvent) => {
      const g = game.current
      if (
        !g ||
        inventoryRef.current ||
        document.pointerLockElement !== canvas.current
      )
        return
      e.preventDefault()
      choose(
        (g.slot + (e.deltaY > 0 ? 1 : -1) + g.slots.length) % g.slots.length,
      )
    }
    const onBlur = () => {
      keys.current.clear()
      jumpQueued.current = false
      drag.current = null
    }
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('mousemove', onMouse)
    window.addEventListener('blur', onBlur)
    document.addEventListener('pointerlockchange', onLock)
    const canvasElement = canvas.current
    canvasElement?.addEventListener('wheel', onWheel, { passive: false })
    setLocked(document.pointerLockElement === canvas.current)
    let frame = 0,
      last = 0,
      report = 0
    const tick = (time: number) => {
      if (
        !activeRef.current ||
        document.hidden ||
        inventoryRef.current ||
        !game.current
      )
        return
      const g = game.current,
        dt = last ? Math.min(0.035, (time - last) / 1000) : 1 / 60
      last = time
      {
        const k = keys.current,
          axis = (pos: string, neg: string) =>
            Number(k.has(pos)) - Number(k.has(neg))
        g.player.yaw += axis('ArrowRight', 'ArrowLeft') * dt * 1.8
        g.player.pitch = Math.max(
          -1.48,
          Math.min(
            1.48,
            g.player.pitch + axis('ArrowUp', 'ArrowDown') * dt * 1.5,
          ),
        )
        movePlayer(
          g.world,
          g.player,
          {
            forward: axis('KeyW', 'KeyS'),
            strafe: axis('KeyD', 'KeyA'),
            jump: jumpQueued.current || k.has('Space'),
            run: k.has('ShiftLeft') || k.has('ShiftRight'),
          },
          dt,
        )
        jumpQueued.current = false
        draw()
      }
      if (time - report > 120 && screen.current) {
        const [x, y, z] = g.player.position
        screen.current.dataset.player = `${x.toFixed(2)},${y.toFixed(2)},${z.toFixed(2)}`
        screen.current.dataset.yaw = g.player.yaw.toFixed(3)
        screen.current.dataset.pitch = g.player.pitch.toFixed(3)
        report = time
      }
      frame = requestAnimationFrame(tick)
    }
    if (!inventoryOpen) frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      keys.current.clear()
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('mousemove', onMouse)
      window.removeEventListener('blur', onBlur)
      document.removeEventListener('pointerlockchange', onLock)
      canvasElement?.removeEventListener('wheel', onWheel)
      if (document.pointerLockElement === canvasElement)
        document.exitPointerLock()
    }
  }, [
    active,
    inventoryOpen,
    choose,
    draw,
    releaseControls,
    dismissInventory,
    interact,
    rotate,
    toggleInventory,
    toggleFly,
  ])
  useEffect(() => {
    if (!active || !ready || focusEntered.current) return
    focusEntered.current = true
    const focused = document.activeElement
    if (focused === document.body || focused?.matches('.world-exit'))
      canvas.current?.focus({ preventScroll: true })
  }, [active, ready])
  useLayoutEffect(() => {
    if (inventoryOpen && inventoryRef.current) {
      const closeOnExternalFocus = (event: FocusEvent) => {
        const target = event.target
        if (
          !(target instanceof HTMLElement) ||
          target === document.body ||
          target === document.documentElement ||
          screen.current?.contains(target)
        )
          return
        // This inline dialog must not reclaim focus from the rest of the page.
        dismissInventory()
      }
      const closeOnExternalPointer = (event: PointerEvent) => {
        if (
          event.target instanceof Node &&
          !screen.current?.contains(event.target)
        )
          dismissInventory()
      }
      document.addEventListener('focusin', closeOnExternalFocus)
      document.addEventListener('pointerdown', closeOnExternalPointer)
      inventoryDialog.current
        ?.querySelector<HTMLButtonElement>('[aria-label="Close inventory"]')
        ?.focus({ preventScroll: true })
      return () => {
        document.removeEventListener('focusin', closeOnExternalFocus)
        document.removeEventListener('pointerdown', closeOnExternalPointer)
      }
    } else if (restoreInventoryFocus.current) {
      restoreInventoryFocus.current = false
      const opener = inventoryOpener.current
      inventoryOpener.current = null
      ;(opener?.isConnected ? opener : canvas.current)?.focus({
        preventScroll: true,
      })
    }
  }, [inventoryOpen, dismissInventory])
  function pointerDown(e: ReactPointerEvent<HTMLCanvasElement>) {
    if (!active || inventoryRef.current) return
    e.currentTarget.focus({ preventScroll: true })
    if (document.pointerLockElement === canvas.current) {
      if (e.button === 0) interact('mine')
      else if (e.button === 2) interact('place')
      return
    }
    drag.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      button: e.button,
      moved: false,
    }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function pointerMove(e: ReactPointerEvent<HTMLCanvasElement>) {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = e.clientX - d.x,
      dy = e.clientY - d.y
    if (!d.moved && Math.hypot(dx, dy) < 3) return
    d.moved = true
    rotate(dx, dy)
    d.x = e.clientX
    d.y = e.clientY
  }
  function pointerUp(e: ReactPointerEvent<HTMLCanvasElement>) {
    const d = drag.current
    drag.current = null
    if (!d || d.id !== e.pointerId) return
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId)
    if (!d.moved && e.pointerType !== 'touch')
      interact(d.button === 2 ? 'place' : 'mine')
  }
  function touchDown(e: ReactPointerEvent<HTMLButtonElement>, key: string) {
    if (!activeRef.current || inventoryRef.current) return
    e.preventDefault()
    keys.current.add(key)
    if (key === 'Space') jumpQueued.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  function touchUp(e: ReactPointerEvent<HTMLButtonElement>, key: string) {
    keys.current.delete(key)
    if (e.currentTarget.hasPointerCapture(e.pointerId))
      e.currentTarget.releasePointerCapture(e.pointerId)
  }
  return (
    <div
      className="world-screen"
      ref={screen}
      data-active={active}
      data-ready={ready}
      data-mined={hud.mined}
      data-placed={hud.placed}
      data-inventory={inventoryOpen}
      data-flying={hud.flying}
      onBlurCapture={(event) => {
        if (
          event.relatedTarget instanceof Node &&
          event.currentTarget.contains(event.relatedTarget)
        )
          return
        keys.current.clear()
        jumpQueued.current = false
        drag.current = null
        if (document.pointerLockElement === canvas.current)
          document.exitPointerLock()
      }}
    >
      <div className="world-game-controls" inert={inventoryOpen}>
        <div className="world-sky">
          <span className="world-sun" />
        </div>
        <canvas
          ref={canvas}
          className="world-canvas"
          aria-label="First-person Soup voxel world"
          tabIndex={ready && active ? 0 : -1}
          onPointerDown={pointerDown}
          onPointerMove={pointerMove}
          onPointerUp={pointerUp}
          onPointerCancel={() => {
            drag.current = null
          }}
          onContextMenu={(e) => {
            if (active) e.preventDefault()
          }}
        />
        {!ready && (
          <div className="world-loading" role="status">
            Loading Soup World…
          </div>
        )}
        {ready && (
          <>
            <div className="world-top-hud">
              <div>
                <span className="world-hud-label">
                  <PixelIcon name="bowl" size={19} /> SOUP WORLD
                </span>
                <span className="world-hud-count">
                  Mined {hud.mined} <i>·</i> Built {hud.placed}
                  {hud.flying && (
                    <>
                      {' '}
                      <i>·</i> FLY
                    </>
                  )}
                </span>
              </div>
              <div className="world-top-actions">
                {!locked && (
                  <button
                    className="world-lock"
                    onClick={requestLock}
                    type="button"
                  >
                    Capture mouse
                  </button>
                )}
                <button
                  type="button"
                  onClick={(event) => toggleInventory(event.currentTarget)}
                >
                  Inventory <PixelIcon name="data" size={14} />
                </button>
                <button type="button" onClick={toggleFly}>
                  {hud.flying ? 'Land' : 'Fly'}
                </button>
                <button type="button" onClick={reset}>
                  Reset world
                </button>
              </div>
            </div>
            <div className="world-crosshair" aria-hidden="true" />
            <div className="world-touch-controls">
              <div className="world-pad">
                {[
                  ['KeyW', '↑'],
                  ['KeyA', '←'],
                  ['KeyS', '↓'],
                  ['KeyD', '→'],
                ].map(([key, label]) => (
                  <button
                    key={key}
                    data-key={key}
                    aria-label={key}
                    type="button"
                    onPointerDown={(e) => touchDown(e, key)}
                    onPointerUp={(e) => touchUp(e, key)}
                    onPointerCancel={(e) => touchUp(e, key)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="world-touch-actions">
                <button
                  type="button"
                  onPointerDown={(e) => touchDown(e, 'Space')}
                  onPointerUp={(e) => touchUp(e, 'Space')}
                  onPointerCancel={(e) => touchUp(e, 'Space')}
                >
                  {hud.flying ? 'Up ↑' : 'Jump ↑'}
                </button>
                {hud.flying && (
                  <button
                    type="button"
                    onPointerDown={(e) => touchDown(e, 'ShiftLeft')}
                    onPointerUp={(e) => touchUp(e, 'ShiftLeft')}
                    onPointerCancel={(e) => touchUp(e, 'ShiftLeft')}
                  >
                    Down ↓
                  </button>
                )}
                <button type="button" onClick={() => interact('mine')}>
                  Mine
                </button>
                <button type="button" onClick={() => interact('place')}>
                  Place
                </button>
              </div>
            </div>
            <HeldBlock block={hud.slots[hud.slot]} />
            <div className="world-bottom-hud">
              <div className="world-hud-status">
                <div className="world-material-name">
                  {BLOCK_INFO[hud.slots[hud.slot]].name}
                </div>
                <div className="world-message" role="status">
                  {message}
                </div>
              </div>
              <div
                className="world-hotbar"
                role="group"
                aria-label="Block inventory"
              >
                {hud.slots.map((block, i) => {
                  const info = BLOCK_INFO[block]
                  return (
                    <button
                      type="button"
                      key={i}
                      data-slot={i}
                      aria-label={`${i + 1} ${info.name}, ${hud.bag[block]} blocks`}
                      aria-pressed={hud.slot === i}
                      onClick={() => choose(i)}
                    >
                      <span className="world-slot-number">{i + 1}</span>
                      <span
                        className="world-block"
                        style={{ background: info.color }}
                      >
                        <MaterialGlyph block={block} />
                      </span>
                      <b>{hud.bag[block]}</b>
                    </button>
                  )
                })}
              </div>
              <p className="world-key-help">
                Click world for keyboard · WASD move · Space jump ·{' '}
                {locked ? 'Mouse look' : 'Drag to look'} · Left mine · Right
                place · Q mine · P place · E inventory · F fly · Esc release
              </p>
            </div>
          </>
        )}
      </div>
      {inventoryOpen && (
        <div className="world-inventory-overlay">
          <section
            className="world-inventory"
            ref={inventoryDialog}
            role="dialog"
            aria-labelledby="world-inventory-title"
          >
            <header>
              <div>
                <p>SOUP / MATERIALS</p>
                <h3 id="world-inventory-title">Inventory.</h3>
              </div>
              <button
                type="button"
                onClick={() => toggleInventory()}
                aria-label="Close inventory"
              >
                <PixelIcon name="close" size={20} />
              </button>
            </header>
            <p className="world-inventory-copy">
              Choose a hotbar slot, then select a block to equip it. Mine more
              materials to refill your bag.
            </p>
            <div className="world-inventory-grid">
              {BLOCK_INFO.map(
                (info, id) =>
                  id !== BLOCK.air &&
                  id !== BLOCK.bedrock && (
                    <button
                      type="button"
                      key={id}
                      data-inventory-block={id}
                      aria-pressed={hud.slots[hud.slot] === id}
                      onClick={() => assignBlock(id as Block)}
                    >
                      <span
                        className="world-block"
                        style={{ background: info.color }}
                      >
                        <MaterialGlyph block={id as Block} />
                      </span>
                      <span>{info.name}</span>
                      <b>{hud.bag[id]}</b>
                    </button>
                  ),
              )}
            </div>
            <p className="world-inventory-copy">
              Selected hotbar slot: {hud.slot + 1}
            </p>
            <div className="world-hotbar world-inventory-hotbar">
              {hud.slots.map((block, i) => {
                const info = BLOCK_INFO[block]
                return (
                  <button
                    key={i}
                    type="button"
                    aria-pressed={hud.slot === i}
                    onClick={() => choose(i)}
                  >
                    <span className="world-slot-number">{i + 1}</span>
                    <span
                      className="world-block"
                      style={{ background: info.color }}
                    >
                      <MaterialGlyph block={block} />
                    </span>
                    <b>{hud.bag[block]}</b>
                  </button>
                )
              })}
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function HeldBlock({ block }: { block: Block }) {
  const info = BLOCK_INFO[block]
  return (
    <svg
      className="world-held-block"
      viewBox="0 0 120 130"
      aria-hidden="true"
      style={{ color: info.color }}
    >
      <polygon
        points="5,37 54,9 116,35 65,67"
        fill="currentColor"
        opacity=".85"
      />
      <polygon points="5,37 65,67 65,128 5,98" fill="currentColor" />
      <polygon
        points="65,67 116,35 116,95 65,128"
        fill="currentColor"
        opacity=".72"
      />
      <path
        d="M5 37L54 9L116 35L116 95L65 128L5 98ZM5 37L65 67L116 35M65 67V128"
        stroke="#211a19"
        strokeWidth="2"
        fill="none"
      />
      {block === BLOCK.ornament && (
        <path
          d={oyuPath}
          transform="matrix(.64 .32 0 .64 11 58)"
          fill="#f3cf76"
        />
      )}
      {'icon' in info && (
        <path
          d={PIXEL_ICONS[info.icon]}
          transform="matrix(2.4 1.2 0 2.4 15 52)"
          fill="#211a19"
          opacity=".7"
        />
      )}
    </svg>
  )
}

const oyuPath = OYU_GLYPH.rows
  .flatMap((row, y) =>
    [...row].flatMap((bit, x) => (bit === '1' ? [`M${x} ${y}h1v1h-1z`] : [])),
  )
  .join('')
function MaterialGlyph({ block }: { block: Block }) {
  if (block === BLOCK.ornament)
    return (
      <svg
        viewBox={`0 0 ${OYU_GLYPH.width} ${OYU_GLYPH.height}`}
        width="27"
        height="15"
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <path fill="#f3cf76" d={oyuPath} />
      </svg>
    )
  const info = BLOCK_INFO[block]
  return 'icon' in info ? <PixelIcon name={info.icon} size={23} /> : null
}
