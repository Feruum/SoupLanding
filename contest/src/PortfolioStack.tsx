import { useId, useRef, useState } from 'react'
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
  const roles = new Map(
    homeModules(projects, home).map((module) => [
      module.project.id,
      module.action,
    ]),
  )
  const [selection, setSelection] = useState<string>()
  const active = layers.find((p) => p.id === selection) ?? layers[0]
  const id = useId()
  const headingId = asProjectIndex ? 'projects-title' : `${id}-title`
  const controls = useRef(new Map<string, HTMLButtonElement>())
  const { copy, tr } = useLocale()
  if (!active) return null
  // DOM order follows the visual order, from the uppermost plate to the base.
  const visualOrder = [...layers].reverse()
  const aligned = layers.every((project) => project.name.length <= 24)
  const layerY = (index: number) =>
    319 - index * 83 - (4 - layers.length) * 41.5
  function select(project: Project, focus = false) {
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
    select(visualOrder[next], true)
  }
  return (
    <section
      className="portfolio-section wrap"
      id={asProjectIndex ? 'projects' : undefined}
      aria-labelledby={headingId}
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
        <p dir="auto">{copy.portfolioIntro}</p>
      </header>
      <div className="portfolio-layout">
        <div className="portfolio-visual" data-aligned={aligned}>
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
                      x1={x + 112 + (selected ? 8 : 0)}
                      y1={y - (selected ? 8 : 0)}
                      x2={340}
                      y2={y}
                    />
                    <g transform={`translate(${x} ${y})`}>
                      <g
                        className="portfolio-plane"
                        data-layer-id={project.id}
                        data-selected={selected}
                        onClick={() => select(project, true)}
                      >
                        <ProductPlate project={project} filled={selected} />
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
          >
            {visualOrder.map((project, index) => {
              const chosen = active.id === project.id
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
                  onClick={() => select(project)}
                  onKeyDown={(event) => onKey(event, index)}
                >
                  <ProductMark project={project} />
                  <span lang="" dir="auto">
                    {project.name}
                  </span>
                  <PixelIcon name="arrowRight" size={16} />
                </button>
              )
            })}
          </div>
        </div>
        <div className="portfolio-panels">
          {layers.map((project) => {
            const selected = active.id === project.id
            const { parent } = relatedProjects(project, projects)
            const role = roles.get(project.id)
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
                tabIndex={selected ? 0 : undefined}
                data-tone={projectTone(project)}
                className="portfolio-panel"
              >
                {selected && (
                  <>
                    <div className="portfolio-panel-top">
                      <ProductMark project={project} />
                      <Status project={project} compact />
                    </div>
                    <h3 lang="" dir="auto">
                      {project.name}
                    </h3>
                    {tagline && (
                      <p className="portfolio-tagline" lang="" dir="auto">
                        {tr(tagline)}
                      </p>
                    )}
                    {context && (
                      <p className="portfolio-context" lang="" dir="auto">
                        {tr(context)}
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
                        {tr(project.status_note)}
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
                  </>
                )}
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
