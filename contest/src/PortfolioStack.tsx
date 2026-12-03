import { useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { projectHref, relatedProjects } from './model'
import type { Project } from './model'
import { homeModules, portfolioProjects } from './home-story'
import type { HomeShowcaseData } from './showcase-data'
import { projectTone } from './product-hero'
import { ProductMark, ProductPlate } from './ProductMark'
import { Status } from './CatalogueContent'
import { ProjectPreview } from './ProjectEvidence'
import { useLocale } from './locale'
import './PortfolioStack.css'

const CYCLE_MS = 3400

export function PortfolioStack({
  projects,
  companyName,
  home,
  asProjectIndex = false,
}: {
  projects: Project[]
  companyName: string
  home?: HomeShowcaseData
  asProjectIndex?: boolean
}) {
  const layers = portfolioProjects(projects)
  const modules = new Map(
    homeModules(projects, home).map((module) => [module.project.id, module]),
  )
  const [selection, setSelection] = useState<string>()
  const [manualPause, setManualPause] = useState(false)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [visible, setVisible] = useState(false)
  const [motionAllowed, setMotionAllowed] = useState(
    () => !matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const [animateSelection, setAnimateSelection] = useState(true)
  const visual = useRef<HTMLDivElement>(null)
  const panels = useRef<HTMLDivElement>(null)
  const active = layers.find((p) => p.id === selection) ?? layers[0]
  const id = useId()
  const headingId = asProjectIndex ? 'projects-title' : `${id}-title`
  const controls = useRef(new Map<string, HTMLButtonElement>())
  const { copy, dataText } = useLocale()
  const autoEnabled = asProjectIndex && layers.length > 1
  const playing =
    autoEnabled &&
    motionAllowed &&
    visible &&
    !manualPause &&
    !hovered &&
    !focused
  const nextId = active
    ? layers[
        (layers.findIndex((project) => project.id === active.id) + 1) %
          layers.length
      ]?.id
    : undefined

  useEffect(() => {
    const element = visual.current
    const preview = panels.current
    if (!autoEnabled || !element || !preview) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const inView = new Set<Element>()
    const sync = () => setVisible(inView.size > 0 && !document.hidden)
    const syncMotion = () => setMotionAllowed(!reduced.matches)
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && entry.intersectionRatio >= 0.2)
            inView.add(entry.target)
          else inView.delete(entry.target)
        }
        sync()
      },
      { threshold: 0.2 },
    )
    observer.observe(element)
    observer.observe(preview)
    document.addEventListener('visibilitychange', sync)
    reduced.addEventListener('change', syncMotion)
    syncMotion()
    return () => {
      observer.disconnect()
      document.removeEventListener('visibilitychange', sync)
      reduced.removeEventListener('change', syncMotion)
    }
  }, [autoEnabled])

  useEffect(() => {
    if (!playing || !nextId) return
    const timer = window.setTimeout(() => {
      setAnimateSelection(true)
      setSelection(nextId)
    }, CYCLE_MS)
    return () => window.clearTimeout(timer)
  }, [playing, nextId])

  if (!active) return null
  // DOM order follows the visual order, from the uppermost plate to the base.
  const visualOrder = [...layers].reverse()
  const aligned = layers.every((project) => project.name.length <= 24)
  const layerY = (index: number) =>
    319 - index * 83 - (4 - layers.length) * 41.5
  function select(project: Project, focus = false, animated = true) {
    setManualPause(true)
    setAnimateSelection(animated)
    setSelection(project.id)
    if (focus) controls.current.get(project.id)?.focus({ preventScroll: true })
  }
  function onKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const last = visualOrder.length - 1
    const next =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? (index + 1) % visualOrder.length
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? (index + last) % visualOrder.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? last
              : undefined
    if (next === undefined) return
    event.preventDefault()
    select(visualOrder[next], true, false)
  }
  return (
    <section
      className="portfolio-section wrap"
      id={asProjectIndex ? 'projects' : undefined}
      aria-labelledby={headingId}
      data-autoplay={playing ? 'playing' : 'paused'}
      data-motion={animateSelection ? 'animated' : 'instant'}
      style={{ '--portfolio-cycle-duration': `${CYCLE_MS}ms` } as CSSProperties}
    >
      <header className="portfolio-heading">
        <div>
          <p className="eyebrow" dir="auto">
            {copy.navEcosystem}
          </p>
          <h2
            id={headingId}
            tabIndex={asProjectIndex ? -1 : undefined}
            dir="auto"
          >
            {copy.portfolioTitle.replace('{company}', () => companyName)}
            <span className="heading-dot">.</span>
          </h2>
        </div>
        <div className="portfolio-heading-actions">
          <p dir="auto">{copy.portfolioIntro}</p>
          {autoEnabled && motionAllowed && (
            <button
              type="button"
              className="portfolio-playback"
              aria-label={
                manualPause ? copy.portfolioPlay : copy.portfolioPause
              }
              title={manualPause ? copy.portfolioPlay : copy.portfolioPause}
              onClick={() => {
                setAnimateSelection(true)
                setManualPause((value) => !value)
              }}
            >
              <PixelIcon name={manualPause ? 'play' : 'pause'} size={16} />
            </button>
          )}
        </div>
      </header>
      <div
        className="portfolio-layout"
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setFocused(false)
        }}
      >
        <div
          className="portfolio-visual"
          data-aligned={aligned}
          data-rich-labels={asProjectIndex}
          ref={visual}
        >
          <div className="portfolio-art">
            <svg
              className="portfolio-svg"
              viewBox="0 0 340 410"
              aria-hidden="true"
              focusable="false"
            >
              {/* Render back-to-front. Every group represents one supplied record. */}
              {layers.map((project, index) => {
                const y = layerY(index)
                // The upper layer is intentionally offset, rather than visually fused into the stack.
                const x =
                  index === layers.length - 1 && layers.length > 2 ? 190 : 164
                const selected = project.id === active.id
                return (
                  <g key={project.id}>
                    <line
                      className="portfolio-guide"
                      data-tone={projectTone(project)}
                      data-selected={selected}
                      x1={x + 112 + (selected ? 12 : 0)}
                      y1={y - (selected ? 18 : 0)}
                      x2={340}
                      y2={y}
                    />
                    <g transform={`translate(${x} ${y})`}>
                      <g
                        className="portfolio-plane"
                        data-layer-id={project.id}
                        data-selected={selected}
                        onClick={() => select(project, true)}
                        onPointerEnter={(event) => {
                          if (event.pointerType === 'mouse') setHovered(true)
                        }}
                        onPointerLeave={() => setHovered(false)}
                      >
                        <g className="portfolio-plane-fill">
                          <ProductPlate project={project} />
                        </g>
                        <g className="portfolio-plane-wire">
                          <ProductPlate project={project} filled={false} />
                        </g>
                        <polygon
                          className="portfolio-plane-hit"
                          points="-114,0 0,-57 114,0 114,18 0,74 -114,18"
                          fill="transparent"
                        />
                      </g>
                    </g>
                  </g>
                )
              })}
            </svg>
            <p className="portfolio-caption sr-only" dir="auto">
              {copy.portfolioCaption}
            </p>
          </div>
          <div
            className="portfolio-tabs"
            role="tablist"
            aria-label={copy.projects}
            aria-orientation="vertical"
            onPointerEnter={(event) => {
              if (event.pointerType === 'mouse') setHovered(true)
            }}
            onPointerLeave={() => setHovered(false)}
          >
            {visualOrder.map((project, index) => {
              const chosen = active.id === project.id
              const module = modules.get(project.id)
              return (
                <button
                  key={project.id}
                  ref={(el) => {
                    if (el) controls.current.set(project.id, el)
                    else controls.current.delete(project.id)
                  }}
                  id={`${id}-tab-${project.id}`}
                  type="button"
                  role="tab"
                  aria-selected={chosen}
                  aria-controls={`${id}-panel-${project.id}`}
                  tabIndex={chosen ? 0 : -1}
                  data-tone={projectTone(project)}
                  style={
                    {
                      '--layer-position': `${(layerY(layers.length - 1 - index) / 410) * 100}%`,
                    } as CSSProperties
                  }
                  onClick={(event) => select(project, false, event.detail > 0)}
                  onKeyDown={(event) => onKey(event, index)}
                >
                  <ProductMark project={project} />
                  {asProjectIndex ? (
                    <span className="portfolio-tab-name">
                      <span lang="" dir="auto">
                        {project.name}
                      </span>
                      <Status project={project} compact />
                    </span>
                  ) : (
                    <span lang="" dir="auto">
                      {project.name}
                    </span>
                  )}
                  <PixelIcon name="arrowRight" size={16} />
                  {asProjectIndex && (module?.purpose || module?.audience) && (
                    <span className="portfolio-tab-summary">
                      {module.purpose && (
                        <span lang="" dir="auto">
                          {dataText(module.purpose)}
                        </span>
                      )}
                      {module.audience && (
                        <span
                          className="portfolio-tab-audience"
                          lang=""
                          dir="auto"
                        >
                          {dataText(module.audience)}
                        </span>
                      )}
                    </span>
                  )}
                </button>
              )
            })}
          </div>
        </div>
        <div
          className="portfolio-panels"
          ref={panels}
          onPointerEnter={(event) => {
            if (event.pointerType === 'mouse') setHovered(true)
          }}
          onPointerLeave={() => setHovered(false)}
        >
          {layers.map((project) => {
            const selected = active.id === project.id
            const { parent } = relatedProjects(project, projects)
            const role = modules.get(project.id)?.action
            const parentRole = parent && role === `Part of ${parent.name}`
            const tagline = parentRole
              ? project.tagline
              : (role ?? project.tagline)
            const firstSentence = project.description?.split(
              /(?<=[.!?])\s+|\n\s*\n/,
            )[0]
            const context = !tagline
              ? (firstSentence ?? project.summary)
              : undefined
            return (
              <article
                key={project.id}
                id={`${id}-panel-${project.id}`}
                role="tabpanel"
                aria-labelledby={`${id}-tab-${project.id}`}
                hidden={!selected}
                inert={!selected}
                aria-hidden={!selected || undefined}
                tabIndex={selected ? 0 : undefined}
                data-tone={projectTone(project)}
                className="portfolio-panel"
              >
                <div className="portfolio-panel-top">
                  <ProductMark project={project} />
                  <Status project={project} compact />
                </div>
                <h3 lang="" dir="auto">
                  {project.name}
                </h3>
                {tagline && (
                  <p className="portfolio-tagline" lang="" dir="auto">
                    {dataText(tagline)}
                  </p>
                )}
                {context && (
                  <p className="portfolio-context" lang="" dir="auto">
                    {dataText(context)}
                  </p>
                )}
                {parent && (
                  <p className="portfolio-relation">
                    <span dir="auto">{copy.partOf}</span>{' '}
                    <a href={projectHref(parent.id)} lang="" dir="auto">
                      {parent.name}
                    </a>
                  </p>
                )}
                {project.status_note && (
                  <p className="status-note" lang="" dir="auto">
                    {dataText(project.status_note)}
                  </p>
                )}
                {project.showcase?.preview && (
                  <ProjectPreview project={project} />
                )}
                <a
                  className="button secondary portfolio-link"
                  href={projectHref(project.id)}
                >
                  <span dir="auto">{copy.exploreProject}</span>
                  <PixelIcon name="arrowRight" />
                </a>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
