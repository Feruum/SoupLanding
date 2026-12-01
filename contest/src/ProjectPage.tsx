import './ProductHeroLab.css'
import { lazy, Suspense, useContext, useEffect, useRef, useState } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import { useScrollMotion } from '../../src/soup/motion/useScrollMotion'
import type { ScrollGroup } from '../../src/soup/motion/scroll-motion'
import {
  ExternalLink,
  LinkList,
  Paragraphs,
  Status,
  glyphFor,
} from './CatalogueContent'
import { LazySectionBoundary } from './LazySectionBoundary'
import { DocumentationScope, ProjectLinkScope } from './docs-context'
import { localDocumentationHref } from './docs-routing'
import { useLocale } from './locale'
import { jumpTo } from './motion'
import { imageResource, relatedProjects, projectHref } from './model'
import type { Project } from './model'
import type { PopularitySnapshot } from './popularity'
import { ProjectPopularity } from './PopularityPanel'
import { FeatureContext, FeatureProof } from './ProjectEvidence'
import {
  ProjectDetailShowcase,
  useProjectGridMotion,
} from './ProjectDetailShowcase'
import {
  layerMemoryMeasurement,
  projectDetailStory,
} from './project-detail-story'
import { ProductStageArtwork } from './ProductStageArtwork'
import { ProductSnapshot } from './ProductSnapshot'
import { productSnapshot } from './product-snapshot'
import {
  heroScene,
  hasInteractiveHero,
  projectFeatureSections,
  projectTone,
} from './product-hero'

declare const __LOCAL_IMAGES__: string[]

const CliJourney = lazy(() => import('./CliJourney'))
const ProductHeroLab = lazy(() =>
  import('./ProductHeroLab').then((module) => ({
    default: module.ProductHeroLab,
  })),
)

function useCommandCopy(command: string) {
  const [message, setMessage] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(command)
      setMessage('Copied to clipboard')
    } catch {
      setMessage('Could not copy. Select the command to copy it manually.')
    }
  }
  return { message, copy }
}
function CopyCommand({ command }: { command: string }) {
  const { message, copy } = useCommandCopy(command)
  const { language, copy: labels } = useLocale()
  return (
    <div className="command">
      <div className="command-bar">
        <span className="terminal-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span lang="en">Install command</span>
        <button onClick={() => void copy()} type="button" lang={language}>
          <PixelIcon
            name={message === 'Copied to clipboard' ? 'check' : 'copy'}
          />{' '}
          {message === 'Copied to clipboard' ? labels.copied : labels.copy}
        </button>
      </div>
      <pre dir="ltr">
        <code>{command}</code>
      </pre>
      <p className="copy-feedback" role="status" lang={language}>
        {message === 'Copied to clipboard'
          ? labels.copied
          : message
            ? labels.copyFailed
            : ''}
      </p>
    </div>
  )
}

function DataImage({ value, name }: { value: string; name: string }) {
  const resource = imageResource(value, __LOCAL_IMAGES__)
  const [failed, setFailed] = useState(false)
  if (resource.kind === 'local' && !failed)
    return (
      <figure className="project-image">
        <img
          src={resource.src}
          alt={`${name} — project image`}
          width={46}
          height={46}
          onError={() => setFailed(true)}
        />
        <figcaption lang="" dir="auto">
          {value}
        </figcaption>
      </figure>
    )
  if (resource.kind === 'external')
    return (
      <div className="image-reference">
        <span className="meta-label">Project image</span>
        <ExternalLink link={{ label: 'Open image', url: resource.href }} />
        <small lang="" dir="auto">
          {value}
        </small>
      </div>
    )
  return (
    <div className="image-reference">
      <span className="meta-label">Image unavailable</span>
      <small lang="" dir="auto">
        {value}
      </small>
    </div>
  )
}

const productMotion: readonly ScrollGroup[] = [
  {
    selector: '.product-feature:not([hidden]) .feature-copy',
    kind: 'text-mask',
  },
  {
    selector: '.product-feature:not([hidden]) .feature-proof',
    kind: 'horizontal-wipe',
    delay: 70,
  },
]

function featureTabGlyph(title?: string): PixelIconName {
  const name = title?.toLowerCase() ?? ''
  if (/agent|policy|security/.test(name)) return 'shield'
  if (/gateway|serve|export|network/.test(name)) return 'network'
  if (/console|config|command/.test(name)) return 'terminal'
  if (/check|decide|evaluat|test|validation/.test(name)) return 'check'
  if (/teach|train|align|model/.test(name)) return 'chip'
  if (/run|deploy|local/.test(name)) return 'play'
  if (/layer|memory/.test(name)) return 'layers'
  return 'file'
}

function FeatureShowcase({
  project,
  features,
}: {
  project: Project
  features: Project['features']
}) {
  const [active, setActive] = useState(0)
  const showcase = useRef<HTMLDivElement>(null)
  const tabs = useRef<HTMLElement>(null)

  useEffect(() => {
    const root = showcase.current
    const nav = tabs.current
    if (!root || !nav) return
    const rows = [...root.querySelectorAll<HTMLElement>('.product-feature')]
    let frame = 0
    const update = () => {
      frame = 0
      const height = nav.offsetHeight
      const size = `${height}px`
      if (root.style.getPropertyValue('--feature-tab-height') !== size)
        root.style.setProperty('--feature-tab-height', size)
      const anchor =
        (document.querySelector('.site-header')?.getBoundingClientRect()
          .bottom ?? 76) +
        height +
        24
      let selected = 0
      for (let index = 0; index < rows.length; index++) {
        if (rows[index].getBoundingClientRect().top <= anchor) selected = index
      }
      setActive(selected)
    }
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    const resize =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(queue)
        : undefined
    resize?.observe(root)
    resize?.observe(nav)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
      resize?.disconnect()
    }
  }, [project.id, features.length])

  // On a narrow screen, keep the selected section's tab visible without
  // scrolling the document vertically or taking focus away from the reader.
  useEffect(() => {
    const nav = tabs.current
    const button = nav?.querySelectorAll<HTMLButtonElement>('button')[active]
    if (!nav || !button) return
    const outer = nav.getBoundingClientRect()
    const item = button.getBoundingClientRect()
    const delta =
      item.left < outer.left
        ? item.left - outer.left
        : item.right > outer.right
          ? item.right - outer.right
          : 0
    if (delta) nav.scrollBy({ left: delta, behavior: 'instant' })
  }, [active])

  return (
    <section className="product-features">
      <div className="panel-heading">
        <h2 tabIndex={-1}>
          Features
          <span className="heading-dot">.</span>
        </h2>
      </div>
      <div className="feature-showcase feature-tabbed" ref={showcase}>
        <nav
          className="feature-index feature-tabs"
          aria-label="Project features"
          lang="en"
          ref={tabs}
        >
          {features.map((feature, i) => (
            <button
              key={i}
              id={`feature-tab-${i}`}
              type="button"
              aria-current={active === i ? 'location' : undefined}
              aria-controls={`feature-${i}`}
              onClick={(event) => {
                setActive(i)
                jumpTo('feature-' + i, event.detail > 0)
              }}
              onKeyDown={(event) => {
                const rtl =
                  getComputedStyle(event.currentTarget).direction === 'rtl'
                const step = rtl ? -1 : 1
                let next: number
                switch (event.key) {
                  case 'ArrowRight':
                    next = (i + step + features.length) % features.length
                    break
                  case 'ArrowLeft':
                    next = (i - step + features.length) % features.length
                    break
                  case 'Home':
                    next = 0
                    break
                  case 'End':
                    next = features.length - 1
                    break
                  default:
                    return
                }
                event.preventDefault()
                setActive(next)
                const target =
                  tabs.current?.querySelectorAll<HTMLButtonElement>('button')[
                    next
                  ]
                target?.focus({ preventScroll: true })
                document.getElementById('feature-' + next)?.scrollIntoView({
                  block: 'start',
                  inline: 'nearest',
                  behavior: 'instant',
                })
              }}
            >
              <PixelIcon name={featureTabGlyph(feature.title)} size={16} />
              <span lang="" dir="auto">
                {feature.title ?? `Feature ${i + 1}`}
              </span>
            </button>
          ))}
        </nav>
        <div className="feature-sequence">
          {features.map((feature, i) => (
            <article
              className="product-feature"
              data-feature-index={i}
              id={`feature-${i}`}
              key={i}
            >
              <div className="feature-copy">
                <p className="feature-tab-kicker" lang="" dir="auto">
                  {project.name} //
                </p>
                <h3
                  tabIndex={-1}
                  lang={feature.title ? '' : 'en'}
                  dir="auto"
                  className={feature.title ? undefined : 'sr-only'}
                >
                  {feature.title ?? `Feature ${i + 1}`}
                </h3>
                <Paragraphs value={feature.text} />
                <FeatureContext project={project} title={feature.title} />
              </div>
              <FeatureProof project={project} title={feature.title} />
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function ProjectPage({
  project,
  projects,
  snapshot,
}: {
  project: Project
  projects: Project[]
  snapshot?: PopularitySnapshot
}) {
  const root = useRef<HTMLDivElement>(null)
  const contentGrid = useRef<HTMLDivElement>(null)
  useProjectGridMotion(contentGrid, project.id)
  useScrollMotion(root, productMotion, true)
  const related = relatedProjects(project, projects)
  const docsScope = useContext(DocumentationScope)
  const localGuides = project.links.filter((link) =>
    localDocumentationHref(link.url, docsScope),
  )
  const primary = !project.install ? localGuides[0] : undefined
  const documentation = project.install
    ? localGuides.find((link) => link.kind === 'docs')
    : undefined
  // Keep this project's supplied site URL usable in its own resource list.
  // Links to other projects and to local guides still use their offline pages.
  const resources = (
    <ProjectLinkScope.Provider
      value={projects.filter((p) => p.id !== project.id)}
    >
      <LinkList links={project.links} showKind />
    </ProjectLinkScope.Provider>
  )
  const { copy } = useLocale()
  const scene = heroScene(project)
  const features = projectFeatureSections(project)
  const staticSnapshot = productSnapshot(project)
  const interactive =
    scene.kind === 'terminal'
      ? hasInteractiveHero(project)
      : Boolean(staticSnapshot)
  const memoryVisual = interactive && scene.kind === 'layers'
  const quickstart = Boolean(
    project.showcase?.quickstart?.length && project.showcase.quickstartIntro,
  )
  const releasedTarget = projects.find(
    (p) =>
      p.id === project.showcase?.primaryProjectId && p.status === 'released',
  )
  const development = project.status === 'in_development'
  const story = projectDetailStory(project)
  const memory = memoryVisual ? layerMemoryMeasurement(project) : undefined
  const inlineResources =
    !project.install &&
    Boolean(project.description || project.audience) &&
    project.links.length > 0 &&
    project.links.length <= 2
  return (
    <div
      ref={root}
      className="marketing-page product-page"
      data-tone={projectTone(project)}
    >
      <div className="product-breadcrumb">
        <a href="#/projects" className="back-link">
          <span className="reverse-arrow">
            <PixelIcon name="arrowRight" />
          </span>{' '}
          {copy.allProjects}
        </a>
        <span lang="" dir="auto">
          {project.name}
        </span>
      </div>
      <section
        className={
          'detail-hero product-hero page-intro ' +
          (interactive ? 'has-interactive-hero' : 'has-plain-hero')
        }
      >
        <div className="product-hero-copy">
          <div className="product-hero-meta">
            <div className="product-identity">
              <div className="product-mark">
                <PixelIcon name={glyphFor(project)} size={24} />
              </div>
              {project.tagline && (
                <span lang="" dir="auto">
                  {project.name}
                </span>
              )}
            </div>
            <Status project={project} compact />
          </div>
          <h1 lang="" dir="auto">
            {project.tagline ? (
              <>
                <span className="sr-only">{project.name}: </span>
                {project.tagline}
              </>
            ) : (
              <>
                {project.name}
                <span className="heading-dot">.</span>
              </>
            )}
          </h1>
        </div>
        <div className="product-hero-body">
          {project.summary && (
            <Paragraphs
              value={project.summary}
              className="detail-summary prose"
            />
          )}
          {project.status_note && (
            <p className="detail-status-note" lang="" dir="auto">
              {project.status_note}
            </p>
          )}
          {project.install ||
          primary ||
          documentation ||
          related.parent ||
          features.length ||
          development ? (
            <div className="product-actions" lang="en">
              {development && (
                <a
                  className="button primary"
                  href={
                    releasedTarget
                      ? projectHref(releasedTarget.id)
                      : '#/projects'
                  }
                >
                  {releasedTarget
                    ? `Explore ${releasedTarget.name} (available now)`
                    : copy.allProjects}
                  <PixelIcon name="arrowRight" />
                </a>
              )}
              {related.parent && (
                <a
                  className="button secondary"
                  href={projectHref(related.parent.id)}
                >
                  Part of{' '}
                  <span lang="" dir="auto">
                    {related.parent.name}
                  </span>
                  <PixelIcon name="arrowRight" />
                </a>
              )}
              {project.install ? (
                <button
                  className="button primary"
                  type="button"
                  onClick={(event) =>
                    jumpTo('product-install', event.detail > 0)
                  }
                >
                  Get started <PixelIcon name="arrowDown" />
                </button>
              ) : (
                primary && <ExternalLink link={primary} />
              )}
              {documentation && documentation !== primary && (
                <ExternalLink link={documentation} />
              )}
              {!project.install && features.length > 0 && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={(event) =>
                    jumpTo('product-features-heading', event.detail > 0)
                  }
                >
                  {'View features'} <PixelIcon name="arrowDown" />
                </button>
              )}
            </div>
          ) : null}
        </div>
      </section>
      {interactive && (
        <section
          className={`product-hero-stage${scene.kind !== 'terminal' ? ' product-hero-stage--snapshot' : ''}${scene.kind === 'shield' ? ' product-hero-stage--wall' : ''}`}
          aria-label={scene.title}
        >
          {scene.kind !== 'shield' && <ProductStageArtwork />}
          {scene.kind === 'terminal' ? (
            <LazySectionBoundary key={project.id} label="illustration">
              <Suspense
                fallback={
                  <div className="hero-lab hero-lab-placeholder" role="status">
                    Loading illustration…
                  </div>
                }
              >
                <ProductHeroLab key={project.id} project={project} />
              </Suspense>
            </LazySectionBoundary>
          ) : staticSnapshot ? (
            <ProductSnapshot snapshot={staticSnapshot} />
          ) : null}
        </section>
      )}
      <ProjectPopularity project={project} detail snapshot={snapshot} />
      <div
        className="project-content-grid"
        ref={contentGrid}
        role="region"
        aria-label={`${project.name} overview and resources`}
      >
        {(project.description || project.audience || project.install) && (
          <section
            className="project-content-row project-content-intro"
            aria-labelledby={
              project.description ||
              project.audience ||
              project.summary ||
              story
                ? 'project-overview-title'
                : undefined
            }
            aria-label={
              project.description ||
              project.audience ||
              project.summary ||
              story
                ? undefined
                : 'Installation'
            }
          >
            {(project.description ||
              project.audience ||
              project.summary ||
              story) && (
              <div
                className="project-content-cell project-intro-copy"
                data-grid-motion="intro"
              >
                <h2 id="project-overview-title" tabIndex={-1}>
                  {project.install
                    ? `Get started with ${project.name}`
                    : (story?.title ?? project.name)}
                </h2>
                <Paragraphs value={project.description} />
                {!project.description && project.summary && (
                  <Paragraphs value={project.summary} />
                )}
                {story?.kind !== 'terminal' &&
                  (!project.description || memoryVisual) &&
                  story?.text && <Paragraphs value={story.text} />}
                {story?.kind !== 'terminal' &&
                  !project.description &&
                  !memoryVisual &&
                  story?.secondaryText && (
                    <Paragraphs value={story.secondaryText} />
                  )}
              </div>
            )}
            {(project.install || project.audience || inlineResources) && (
              <div className="project-content-cell project-intro-aside">
                {project.install && (
                  <div
                    className="project-install"
                    id="product-install"
                    data-grid-motion="install"
                  >
                    <h3 tabIndex={-1}>Install {project.name}</h3>
                    <CopyCommand command={project.install} />
                    {quickstart && (
                      <button
                        type="button"
                        className="button secondary cli-quickstart-link"
                        aria-controls="cli-guide"
                        onClick={(event) =>
                          jumpTo('cli-guide', event.detail > 0)
                        }
                      >
                        Step-by-step guide <PixelIcon name="arrowDown" />
                      </button>
                    )}
                  </div>
                )}
                {project.audience && (
                  <div className="project-audience">
                    <h3>Who it's for</h3>
                    <Paragraphs value={project.audience} />
                  </div>
                )}
                {inlineResources && (
                  <div className="project-links project-inline-links">
                    <h3>Resources</h3>
                    {resources}
                  </div>
                )}
              </div>
            )}
          </section>
        )}
        <ProjectDetailShowcase project={project} onExplore={jumpTo} />
        {memoryVisual && (
          <section
            className="project-content-row project-content-memory"
            aria-label="Layer memory in practice"
          >
            <div className="project-content-cell project-memory-copy">
              <h3>{story?.secondaryTitle}</h3>
              <p>{story?.secondaryText}</p>
              {memory && (
                <div className="project-memory-meter" data-grid-motion="meter">
                  <div className="project-memory-values">
                    <strong>{memory.peak}</strong>
                    <span>of {memory.capacity} VRAM</span>
                  </div>
                  <div
                    className="project-memory-track"
                    role="meter"
                    aria-label="Peak video memory relative to laptop GPU capacity"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(memory.fraction * 100)}
                    aria-valuetext={`${memory.peak} of ${memory.capacity}`}
                  >
                    <span style={{ width: `${memory.fraction * 100}%` }} />
                  </div>
                </div>
              )}
            </div>
          </section>
        )}
        <div className="project-content-row project-content-footer">
          {!inlineResources && project.links.length > 0 && (
            <section
              className="project-content-cell project-links"
              aria-labelledby="project-links-title"
            >
              <h2 id="project-links-title">Resources</h2>
              {resources}
            </section>
          )}
          <section
            className="project-content-cell project-metadata"
            aria-labelledby="project-metadata-title"
          >
            <h2 id="project-metadata-title">Project information</h2>
            <dl className="project-meta-list">
              <div>
                <dt>Project ID</dt>
                <dd lang="" dir="auto">
                  {project.id}
                </dd>
              </div>
              {project.category && (
                <div>
                  <dt>Category</dt>
                  <dd lang="" dir="auto">
                    {project.category}
                  </dd>
                </div>
              )}
              {project.image && (
                <div className="project-asset-fact">
                  <dt>Project asset</dt>
                  <dd>
                    <DataImage value={project.image} name={project.name} />
                  </dd>
                </div>
              )}
              {project.license && (
                <div>
                  <dt>License</dt>
                  <dd lang="" dir="auto">
                    {project.license}
                  </dd>
                </div>
              )}
              {project.updated && (
                <div>
                  <dt>Catalogue updated</dt>
                  <dd lang="" dir="auto">
                    <time dateTime={project.updated}>{project.updated}</time>
                  </dd>
                </div>
              )}
              {project.featured !== undefined && (
                <div>
                  <dt>Featured</dt>
                  <dd>{project.featured ? 'Yes' : 'No'}</dd>
                </div>
              )}
              {project.parent && (
                <div>
                  <dt>Parent project</dt>
                  <dd>
                    {related.parent ? (
                      <a
                        className="text-link"
                        href={projectHref(related.parent.id)}
                        lang=""
                        dir="auto"
                      >
                        {related.parent.name} <small>({project.parent})</small>
                      </a>
                    ) : (
                      <span lang="" dir="auto">
                        {project.parent} <small>(not listed)</small>
                      </span>
                    )}
                  </dd>
                </div>
              )}
              {related.children.length > 0 && (
                <div>
                  <dt>Related projects</dt>
                  <dd className="tags">
                    {related.children.map((child) => (
                      <a
                        className="text-link"
                        href={projectHref(child.id)}
                        key={child.id}
                        lang=""
                        dir="auto"
                      >
                        {child.name}
                      </a>
                    ))}
                  </dd>
                </div>
              )}
              {project.tags.length > 0 && (
                <div>
                  <dt>Tags</dt>
                  <dd className="tags">
                    {project.tags.map((tag) => (
                      <span key={tag} lang="" dir="auto">
                        {tag}
                      </span>
                    ))}
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </div>
      </div>
      {quickstart && project.install && (
        <LazySectionBoundary key={project.id} label="guide">
          <Suspense
            fallback={
              <p role="status" className="wrap">
                Loading guide…
              </p>
            }
          >
            <CliJourney key={project.id} project={project} />
          </Suspense>
        </LazySectionBoundary>
      )}
      {features.length > 0 && (
        <div id="product-features-heading">
          <FeatureShowcase project={project} features={features} />
        </div>
      )}
    </div>
  )
}
