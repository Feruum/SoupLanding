import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { SOUP_GLYPH } from '../../src/soup/glyphs'
import './WorldPreview.css'

const FooterSandbox = lazy(() => import('./FooterSandbox'))

class WorldLoadBoundary extends Component<
  { children: ReactNode; onFailure: () => void },
  { failed: boolean }
> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch() {
    this.props.onFailure()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

// A small, static scene using the existing world palette and bitmap landmark.
// It requires neither a canvas context nor the game's renderer or simulation.
const landmark = SOUP_GLYPH.rows
  .filter((_, row) => row % 2 === 0)
  .flatMap((row, y) =>
    [...row].flatMap((cell, x) =>
      x % 2 === 0 && cell === '1' ? [`M${x / 2} ${y}h1v1h-1z`] : [],
    ),
  )
  .join('')

function PreviewScene() {
  return (
    <svg
      className="world-preview-art"
      viewBox="0 0 320 144"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="world-preview-sky" x2="0" y2="1">
          <stop stopColor="#4b93c7" />
          <stop offset="1" stopColor="#e8d8b2" />
        </linearGradient>
        <pattern
          id="world-preview-ground"
          width="16"
          height="12"
          patternUnits="userSpaceOnUse"
        >
          <rect width="16" height="12" fill="#9ca75b" />
          <path d="M1 4h4v2H1zM10 9h3v1h-3z" fill="#8b984f" />
        </pattern>
      </defs>
      <rect width="320" height="144" fill="url(#world-preview-sky)" />
      <rect x="222" y="19" width="18" height="18" fill="#ffe5a0" />
      <path
        d="M0 78V66h16V54h14V42h14V31h12v12h12v16h16v12h20v7H119V62h12V47h12V29h14v18h13v14h12v10h13V57h13V41h16v14h12v10h28V51h14V39h14v18h14v10h14v11Z"
        fill="#838c91"
      />
      <path
        d="M30 42h14V31h12v12h12v9H42v-5H30ZM131 47h12V29h14v18h13v8h-15v-6h-24ZM208 41h16v14h-16ZM278 39h14v18h-14z"
        fill="#dae8ec"
      />
      <path d="M0 78h320v66H0z" fill="url(#world-preview-ground)" />
      <path d="M0 94h62v4h25v5h146v-5h25v-4h62v50H0Z" fill="#a4af66" />
      <path d="M127 105h66v39H127z" fill="#8f6d49" opacity=".35" />
      <g transform="translate(126 53) scale(2)">
        <path d={landmark} transform="translate(1 1)" fill="#77331e" />
        <path d={landmark} fill="#d77748" />
      </g>
      <g transform="translate(73 72)">
        <path d="M0 8h5V4h6V0h18v4h6v4h5v20H0z" fill="#ded6bf" />
        <path d="M0 18h40v3H0z" fill="#3b99ab" />
        <path d="M15 17h10v11H15z" fill="#846345" />
      </g>
      <g transform="translate(213 75)">
        <path d="M0 8h5V4h6V0h18v4h6v4h5v20H0z" fill="#ded6bf" />
        <path d="M0 18h40v3H0z" fill="#3b99ab" />
        <path d="M15 17h10v11H15z" fill="#846345" />
      </g>
    </svg>
  )
}

export default function FooterWorldPreview() {
  const [mode, setMode] = useState<'preview' | 'playing' | 'webgl' | 'module'>(
    'preview',
  )
  const play = useRef<HTMLButtonElement>(null)
  const exit = useRef<HTMLButtonElement>(null)
  const interacted = useRef(false)
  const playing = mode === 'playing'
  const unavailable = useCallback(() => setMode('webgl'), [])
  const loadFailure = useCallback(() => setMode('module'), [])
  useEffect(() => {
    if (!interacted.current) return
    if (playing) {
      // A cached import can resolve before this effect; don't steal focus from
      // the already-mounted canvas in that case.
      if (!document.activeElement || document.activeElement === document.body)
        exit.current?.focus({ preventScroll: true })
    } else {
      play.current?.focus({ preventScroll: true })
    }
  }, [playing, mode])
  const preview = (loading = false) => (
    <div className="world-preview">
      <PreviewScene />
      <div className="world-preview-controls">
        {loading ? (
          <p role="status">Loading Soup World…</p>
        ) : (
          <>
            {mode === 'webgl' && (
              <p role="status">Soup World couldn’t start in this browser.</p>
            )}
            {mode === 'module' && (
              <p role="status">Could not load Soup World.</p>
            )}
            <button
              ref={play}
              type="button"
              className="button primary world-play"
              onClick={() => {
                if (mode === 'module') {
                  location.reload()
                  return
                }
                interacted.current = true
                setMode('playing')
              }}
            >
              {mode === 'module'
                ? 'Reload page'
                : mode === 'webgl'
                  ? 'Retry Soup World'
                  : 'Play Soup World'}
              <PixelIcon name="arrowRight" />
            </button>
          </>
        )}
      </div>
    </div>
  )
  return (
    <section
      className="footer-sandbox"
      aria-labelledby="soup-world-heading"
      lang="en"
    >
      <div className="world-inner">
        <header className="world-heading">
          <div>
            <p className="eyebrow">
              <span className="accent-pixel" /> Soup world
            </p>
            <h2 id="soup-world-heading">
              Build in the steppe<span className="heading-dot">.</span>
            </h2>
            <p>
              Explore a voxel world inspired by the Kazakh steppe. Collect Soup
              blocks and build with them.
            </p>
          </div>
          <div className="world-heading-actions">
            <span className="world-mode">
              <PixelIcon name="chip" /> Creative sandbox · Local save
            </span>
            {playing && (
              <button
                ref={exit}
                className="button secondary world-exit"
                type="button"
                onClick={() => setMode('preview')}
              >
                Exit game <PixelIcon name="close" />
              </button>
            )}
          </div>
        </header>
        <div className="world-slot">
          {playing ? (
            <WorldLoadBoundary onFailure={loadFailure}>
              <Suspense fallback={preview(true)}>
                <FooterSandbox onUnavailable={unavailable} />
              </Suspense>
            </WorldLoadBoundary>
          ) : (
            preview()
          )}
        </div>
      </div>
    </section>
  )
}
