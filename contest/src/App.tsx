import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { communityIcon } from './community-icons'
import { OrnamentBand } from '../../src/soup/ornament/OrnamentBand'
import { OYU_ROWS } from '../../src/soup/ornament/bitmap'
import {
  filterProjects,
  parseSite,
  projectHref,
  routeFromHash,
  safeHref,
  statusLabel,
} from './model'
import type { Company, Filters, Project, Site } from './model'
import { useTheme } from './theme'
import {
  CatalogueSummary,
  ExternalLink,
  LinkList,
  Paragraphs,
  Status,
  glyphFor,
} from './CatalogueContent'
import { CopyCommand } from './CopyCommand'
import { LazySectionBoundary } from './LazySectionBoundary'
import { FooterLanguages, useLocale } from './locale'
import { EcosystemDashboard, ProjectPopularity } from './PopularityPanel'
import { fieldGlyph } from './wordmark'
import { OYU_GLYPH } from '../../src/soup/glyphs'
import { Intro, jumpTo, useIntro } from './motion'
import { SoupBowl } from '../../src/soup/SoupBowl'
import FooterPixelWordmark from './FooterPixelWordmark'
import FooterWorldPreview from './FooterWorldPreview'
import { ProjectPreview } from './ProjectEvidence'
import { heroScene, projectTone } from './product-hero'
import { docsHref, accessibleDocs } from './docs-routing'
import { DocumentationScope, ProjectLinkScope } from './docs-context'
import type * as CompanyPeopleComponents from './CompanyPeople'
import type { PopularitySnapshot } from './popularity'
import type * as AboutEditorialComponents from './AboutEditorial'
import type * as HomeStoryComponents from './HomeStory'
import { useScrollMotion } from '../../src/soup/motion/useScrollMotion'
import type { ScrollGroup } from '../../src/soup/motion/scroll-motion'

const DocCenter = lazy(() => import('./DocCenter'))
const ProjectPage = lazy(() => import('./ProjectPage'))
const HeroPixelField = lazy(() =>
  import('../../src/components/HeroPixelField').then(({ HeroPixelField }) => ({
    default: HeroPixelField,
  })),
)
// The Motion-powered editorial page and its team illustrations are needed
// only on the extended About route. Mount the full page after they load so
// scroll observers still see every section on their first measurement.
type AboutExtras = Pick<
  typeof AboutEditorialComponents,
  'AboutEmblem' | 'AboutMissionWave'
> &
  Pick<typeof CompanyPeopleComponents, 'SoupTeam' | 'SoupJoin'>
const ExtendedAboutPage = lazy(async () => {
  const [editorial, people] = await Promise.all([
    import('./AboutEditorial'),
    import('./CompanyPeople'),
    import('./CompanyMotion.css'),
  ])
  const extras: AboutExtras = {
    AboutEmblem: editorial.AboutEmblem,
    AboutMissionWave: editorial.AboutMissionWave,
    SoupTeam: people.SoupTeam,
    SoupJoin: people.SoupJoin,
  }
  return {
    default: ({ site }: { site: Site }) => (
      <AboutPage site={site} extras={extras} />
    ),
  }
})
const CoreAboutPage = lazy(async () => {
  await import('./CompanyMotion.css')
  return { default: AboutPage }
})

// The static wordmark is independent of the progressive canvas effect.
// A failed decorative chunk must never take the catalogue offline.
class DecorativeBoundary extends Component<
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

const emptyFilters: Filters = { query: '', status: '', category: '' }
const pixelPath = OYU_ROWS.flatMap((row, y) =>
  [...row].flatMap((cell, x) => (cell === '1' ? [`M${x} ${y}h1v1h-1z`] : [])),
).join('')
function OrnamentMark({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 65 33"
      aria-hidden="true"
      fill="currentColor"
      shapeRendering="crispEdges"
    >
      <path d={pixelPath} />
    </svg>
  )
}

function CompanyEmail({ email }: { email: string }) {
  const href = safeHref(`mailto:${email}`)
  return href ? (
    <a className="text-link" href={href} lang="" dir="auto">
      {email}
    </a>
  ) : (
    <span lang="" dir="auto">
      {email}
    </span>
  )
}

function SectionLink({
  section,
  children,
  className,
}: {
  section: 'projects' | 'about'
  children: ReactNode
  className?: string
}) {
  function repeatNavigation(event: MouseEvent<HTMLAnchorElement>) {
    if (
      location.hash === `#/${section}` &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.shiftKey &&
      !event.altKey
    ) {
      event.preventDefault()
      document.getElementById(section)?.scrollIntoView()
      document
        .getElementById(`${section}-title`)
        ?.focus({ preventScroll: true })
    }
  }
  return (
    <a className={className} href={`#/${section}`} onClick={repeatNavigation}>
      {children}
    </a>
  )
}

function Header({
  company,
  projects,
}: {
  company?: Company
  projects: Project[]
}) {
  const { resolved, toggle } = useTheme()
  const { copy } = useLocale()
  const [open, setOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [mobileProjectsOpen, setMobileProjectsOpen] = useState(false)
  const header = useRef<HTMLElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const mobileTrigger = useRef<HTMLButtonElement>(null)
  const triggerPointer = useRef<string | undefined>(undefined)
  function closeMobile() {
    setMobileOpen(false)
    setMobileProjectsOpen(false)
  }
  function chooseNavigation(event: MouseEvent<HTMLAnchorElement>) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    const href = event.currentTarget.getAttribute('href')
    const opener = mobileOpen ? mobileTrigger.current : trigger.current
    setOpen(false)
    closeMobile()
    if (href?.startsWith('mailto:')) {
      if (mobileOpen || open) opener?.focus({ preventScroll: true })
      return
    }
    if (href !== location.hash) return
    event.preventDefault()
    if (href === '#/projects') {
      document.getElementById('projects')?.scrollIntoView()
      document.getElementById('projects-title')?.focus({ preventScroll: true })
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' })
      document.getElementById('main')?.focus({ preventScroll: true })
    }
  }
  const closeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  )
  const cancelClose = () => clearTimeout(closeTimer.current)
  const hoverOpen = () => {
    cancelClose()
    setOpen(true)
  }
  const hoverClose = () => {
    cancelClose()
    closeTimer.current = setTimeout(() => {
      // Incidental pointer movement must not remove a keyboard-focused link.
      if (
        header.current
          ?.querySelector('.mega-menu')
          ?.contains(document.activeElement)
      )
        return
      setOpen(false)
    }, 140)
  }
  useEffect(() => () => clearTimeout(closeTimer.current), [])
  useEffect(() => {
    const node = header.current
    if (!node) return
    const measure = () =>
      document.documentElement.style.setProperty(
        '--site-header-height',
        node.getBoundingClientRect().height + 'px',
      )
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    const mobile = matchMedia('(max-width: 767px)')
    const reset = () => {
      if (mobile.matches) {
        cancelClose()
        setOpen(false)
      } else closeMobile()
    }
    mobile.addEventListener('change', reset)
    return () => mobile.removeEventListener('change', reset)
  }, [])
  useEffect(() => {
    if (!open && !mobileOpen) return
    const close = () => {
      setOpen(false)
      closeMobile()
    }
    const outside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !header.current?.contains(event.target)
      )
        close()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      close()
      ;(mobileOpen ? mobileTrigger.current : trigger.current)?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('hashchange', close)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('hashchange', close)
    }
  }, [open, mobileOpen])
  return (
    <>
      <a
        className="skip-link"
        href="#main"
        lang="en"
        onClick={(event) => {
          event.preventDefault()
          document.getElementById('main')?.focus()
        }}
      >
        Skip to content
      </a>
      <header
        ref={header}
        className="site-header"
        onPointerLeave={(event) => {
          if (event.pointerType === 'mouse') hoverClose()
        }}
        onBlur={(event) => {
          if (
            event.relatedTarget instanceof Node &&
            !header.current?.contains(event.relatedTarget)
          ) {
            setOpen(false)
            closeMobile()
          }
        }}
      >
        <div className="header-inner wrap">
          <a
            className="brand"
            href="#/"
            aria-label={company ? `${company.name} home` : 'Home'}
            onClick={(event) => {
              setOpen(false)
              closeMobile()
              if (location.hash === '#/' || !location.hash) {
                event.preventDefault()
                window.scrollTo({ top: 0 })
              }
            }}
          >
            <img src="./brand/mark.svg" width="34" height="34" alt="" />
            {company && (
              <span lang="" dir="auto">
                {company.name}
                <span className="brand-dot">.</span>
              </span>
            )}
          </a>
          <nav className="desktop-navigation" aria-label="Main navigation">
            <button
              className="products-trigger"
              ref={trigger}
              type="button"
              aria-expanded={open}
              aria-controls={open ? 'products-menu' : undefined}
              onPointerEnter={(event) => {
                if (event.pointerType === 'mouse' && projects.length)
                  hoverOpen()
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === 'mouse') hoverClose()
              }}
              onPointerDown={(event) => {
                triggerPointer.current = event.pointerType
              }}
              onClick={(event) => {
                cancelClose()
                // Use the input that produced this click, not the device's
                // primary pointer media query (e.g. hybrid/Firefox devices).
                const mouse =
                  event.detail > 0 && triggerPointer.current === 'mouse'
                triggerPointer.current = undefined
                if (mouse) setOpen(true)
                else setOpen((value) => !value)
              }}
              disabled={!projects.length}
            >
              <span>{copy.projects}</span>
              <svg
                className="menu-chevron"
                aria-hidden="true"
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
              >
                <path
                  d="m2.5 4.5 3.5 3.5 3.5-3.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            {company && (
              <a
                href={docsHref()}
                onPointerEnter={hoverClose}
                onClick={chooseNavigation}
                aria-current={
                  location.hash.startsWith('#/docs') ? 'page' : undefined
                }
              >
                {copy.documentation}
              </a>
            )}
            {company && (
              <a
                href="#/about"
                onPointerEnter={hoverClose}
                onClick={chooseNavigation}
                aria-current={location.hash === '#/about' ? 'page' : undefined}
              >
                {copy.about}
              </a>
            )}
            {company?.email && (
              <a
                href={safeHref(`mailto:${company.email}`)}
                onPointerEnter={hoverClose}
                onClick={chooseNavigation}
              >
                {copy.contact}
              </a>
            )}
          </nav>
          <div className="header-actions">
            {company?.links
              .filter(
                (link) =>
                  safeHref(link.url) &&
                  ['github', 'social', 'community'].includes(link.kind ?? ''),
              )
              .slice(0, 3)
              .map((link, i) => (
                <a
                  key={i}
                  className="social-link"
                  href={safeHref(link.url)}
                  aria-label={link.label ?? link.kind ?? 'Link'}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <PixelIcon
                    name={
                      link.kind === 'github'
                        ? 'github'
                        : link.kind === 'community'
                          ? /telegram|t\.me/i.test(
                              `${link.label ?? ''} ${link.url}`,
                            )
                            ? 'arrowUpRight'
                            : 'chat'
                          : 'network'
                    }
                    size={18}
                  />
                </a>
              ))}
            <button
              type="button"
              className="theme-control"
              aria-label={copy.themeToggle}
              title={copy.themeToggle}
              aria-pressed={resolved === 'dark'}
              onClick={(event) => toggle(event.currentTarget)}
            >
              <PixelIcon name="theme" size={19} />
            </button>
            <button
              type="button"
              ref={mobileTrigger}
              className="mobile-menu-toggle"
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              lang="en"
              aria-expanded={mobileOpen}
              aria-controls="mobile-navigation-panel"
              onClick={() => {
                cancelClose()
                setOpen(false)
                if (mobileOpen) closeMobile()
                else setMobileOpen(true)
              }}
            >
              <PixelIcon name={mobileOpen ? 'close' : 'menu'} size={22} />
            </button>
          </div>
        </div>
        <div
          className="mobile-menu"
          id="mobile-navigation-panel"
          hidden={!mobileOpen}
        >
          <nav className="mobile-navigation" aria-label="Mobile navigation">
            <button
              type="button"
              className="mobile-nav-row mobile-projects-toggle"
              aria-expanded={mobileProjectsOpen}
              aria-controls="mobile-project-list"
              onClick={() => setMobileProjectsOpen((value) => !value)}
            >
              <span>{copy.projects}</span>
              <svg
                className="menu-chevron"
                aria-hidden="true"
                width="14"
                height="14"
                viewBox="0 0 12 12"
                fill="none"
              >
                <path
                  d="m2.5 4.5 3.5 3.5 3.5-3.5"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <div
              id="mobile-project-list"
              className="mobile-project-list"
              hidden={!mobileProjectsOpen}
            >
              <a
                className="mobile-all-projects"
                href="#/projects"
                onClick={chooseNavigation}
              >
                {copy.allProjects} <PixelIcon name="arrowRight" size={16} />
              </a>
              {filterProjects(projects, emptyFilters).map((project) => (
                <a
                  className="mobile-project-link"
                  href={projectHref(project.id)}
                  key={project.id}
                  data-tone={projectTone(project)}
                  onClick={chooseNavigation}
                  aria-current={
                    location.hash === projectHref(project.id)
                      ? 'page'
                      : undefined
                  }
                >
                  <span className="mobile-project-icon">
                    <PixelIcon name={glyphFor(project)} size={20} />
                  </span>
                  <span className="mobile-project-text">
                    <strong lang="" dir="auto">
                      {project.name}
                    </strong>
                    {project.category && (
                      <small
                        className="mobile-project-category"
                        lang=""
                        dir="auto"
                      >
                        {project.category}
                      </small>
                    )}
                    <Status project={project} compact />
                  </span>
                  <PixelIcon name="arrowRight" size={15} />
                </a>
              ))}
            </div>
            {company && (
              <a
                className="mobile-nav-row"
                href={docsHref()}
                onClick={chooseNavigation}
                aria-current={
                  location.hash.startsWith('#/docs') ? 'page' : undefined
                }
              >
                {copy.documentation} <PixelIcon name="arrowRight" size={15} />
              </a>
            )}
            {company && (
              <a
                className="mobile-nav-row"
                href="#/about"
                onClick={chooseNavigation}
                aria-current={location.hash === '#/about' ? 'page' : undefined}
              >
                {copy.about} <PixelIcon name="arrowRight" size={15} />
              </a>
            )}
            {company?.email && (
              <a
                className="mobile-nav-row"
                href={safeHref(`mailto:${company.email}`)}
                onClick={chooseNavigation}
              >
                {copy.contact} <PixelIcon name="arrowUpRight" size={15} />
              </a>
            )}
          </nav>
        </div>
        {open && (
          <div
            className="mega-menu"
            id="products-menu"
            onPointerEnter={cancelClose}
            onPointerLeave={(event) => {
              if (event.pointerType === 'mouse') hoverClose()
            }}
          >
            <div className="mega-inner wrap">
              <div className="mega-heading">
                <span className="meta-label">{copy.projects} //</span>
                <div className="mega-heading-actions">
                  <a
                    href={docsHref()}
                    className="text-link"
                    onClick={chooseNavigation}
                  >
                    {copy.documentation} <PixelIcon name="arrowRight" />
                  </a>
                  <a
                    href="#/projects"
                    className="text-link"
                    onClick={chooseNavigation}
                  >
                    {copy.allProjects} <PixelIcon name="arrowDown" />
                  </a>
                </div>
              </div>
              <div className="mega-grid" data-count={projects.length}>
                {filterProjects(projects, emptyFilters).map((project) => (
                  <a
                    key={project.id}
                    href={projectHref(project.id)}
                    className="mega-project"
                    data-tone={projectTone(project)}
                    onClick={chooseNavigation}
                  >
                    <div className="mega-icon-row">
                      <span className="card-icon">
                        <PixelIcon name={glyphFor(project)} size={20} />
                      </span>
                      <PixelIcon name="arrowRight" />
                    </div>
                    <strong lang="" dir="auto">
                      {project.name}
                    </strong>
                    <CatalogueSummary project={project} />
                    <Status project={project} />
                    {project.status_note && (
                      <small className="status-note" lang="" dir="auto">
                        {project.status_note}
                      </small>
                    )}
                  </a>
                ))}
              </div>
            </div>
          </div>
        )}
      </header>
    </>
  )
}

function Footer({
  company,
  projects,
  pageKey,
  world = false,
}: {
  company: Company
  projects: Project[]
  pageKey: string
  world?: boolean
}) {
  const { copy } = useLocale()
  return (
    <footer className="footer site-footer">
      <OrnamentBand />
      <div className="footer-columns wrap">
        <div className="footer-identity">
          <a className="brand" href="#/">
            <img src="./brand/mark.svg" width="34" height="34" alt="" />
            <span lang="" dir="auto">
              {company.name}
              <span className="brand-dot">.</span>
            </span>
          </a>
          <SoupBowl />
        </div>
        <div className="footer-group">
          <h2>{copy.projects}</h2>
          <ul>
            {filterProjects(projects, emptyFilters).map((p) => (
              <li key={p.id}>
                <a href={projectHref(p.id)} lang="" dir="auto">
                  {p.name}
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="footer-group">
          <h2>{copy.company}</h2>
          <ul>
            <li>
              <a href="#/about">{copy.about}</a>
            </li>
            <li>
              <a href="#/projects">{copy.allProjects}</a>
            </li>
            <li>
              <a href={docsHref()}>{copy.documentation}</a>
            </li>
            {company.email && (
              <li>
                <CompanyEmail email={company.email} />
              </li>
            )}
          </ul>
        </div>
        {company.links.length > 0 && (
          <div className="footer-group footer-socials">
            <h2>{copy.footerCommunity}</h2>
            <ul>
              {company.links.map((link, i) => (
                <li key={i}>
                  <ExternalLink link={link} icon={communityIcon(link.url)} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <FooterLanguages />
      {world ? (
        <FooterWorldPreview key={pageKey} />
      ) : (
        <FooterPixelWordmark key={pageKey} name={company.name} />
      )}
      <div className="footer-bottom wrap">
        <span lang="" dir="auto">
          {company.name}
        </span>
        <a
          className="back-top"
          href="#main"
          onClick={(event) => {
            event.preventDefault()
            window.scrollTo({
              top: 0,
              behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 'auto'
                : 'smooth',
            })
            document.getElementById('main')?.focus({ preventScroll: true })
          }}
        >
          {copy.backTop}{' '}
          <span className="reverse-arrow">
            <PixelIcon name="arrowDown" />
          </span>
        </a>
      </div>
    </footer>
  )
}

function Hero({
  company,
  projects,
}: {
  company: Company
  projects: Project[]
}) {
  const { copy } = useLocale()
  const introPhase = useIntro()
  const glyph = useMemo(() => fieldGlyph(company.name), [company.name])
  const [painted, setPainted] = useState(false)
  const onPainted = useCallback(() => setPainted(true), [])
  const onFieldFailure = useCallback(() => setPainted(false), [])
  const ready = projects.find(
    (project) => project.status === 'released' && project.install,
  )
  const lead = company.about?.split(/\n\s*\n/).find((part) => part.trim())
  return (
    <section
      className={`hero reference-hero classic-hero${glyph ? ' original-hero' : ''}`}
      id="home"
      data-hero-sentinel
    >
      {glyph ? (
        <div className="soup-hero-field" aria-hidden="true">
          <DecorativeBoundary onFailure={onFieldFailure}>
            <Suspense fallback={null}>
              <HeroPixelField
                glyph={glyph}
                stampGlyph={OYU_GLYPH}
                onPainted={onPainted}
                effectActivation="interaction"
              />
            </Suspense>
          </DecorativeBoundary>
        </div>
      ) : (
        <div className="hero-grid" aria-hidden="true" />
      )}
      <Intro phase={introPhase} />
      <div className="wrap hero-content">
        {glyph ? (
          <div className="original-wordmark-slot hero-mark">
            <svg
              className={`soup-wordmark ${painted ? 'painted' : ''}`}
              data-hero-wordmark
              viewBox={`0 0 ${glyph.width} ${glyph.height}`}
              aria-hidden="true"
              shapeRendering="crispEdges"
            >
              {glyph.rows.flatMap((row, y) =>
                [...row].map((bit, x) =>
                  bit === '1' ? (
                    <rect
                      key={`${x}-${y}`}
                      x={x}
                      y={y}
                      width="1"
                      height="1"
                      fill={y < 6 ? '#f7d4c4' : y < 12 ? '#e07b4f' : '#77331e'}
                    />
                  ) : null,
                ),
              )}
            </svg>
          </div>
        ) : (
          <OrnamentMark className="hero-fallback-mark" />
        )}
        <h1 className="hero-headline" data-hero-quiet lang="" dir="auto">
          {company.tagline ?? company.name}
        </h1>
        {lead && (
          <p className="classic-hero-lead" data-hero-quiet lang="" dir="auto">
            {lead}
          </p>
        )}
        {ready?.install && (
          <CopyCommand key={ready.install} command={ready.install} compact />
        )}
        <div className="hero-actions" data-hero-quiet>
          <SectionLink section="projects" className="button primary">
            {copy.allProjects} <PixelIcon name="arrowDown" />
          </SectionLink>
          {ready && (
            <a className="button secondary" href={projectHref(ready.id)}>
              {copy.navStart} ·{' '}
              <span lang="" dir="auto">
                {ready.name}
              </span>{' '}
              <PixelIcon name="arrowRight" />
            </a>
          )}
        </div>
      </div>
      <div className="hero-baseline wrap" data-hero-quiet>
        <span>
          {glyph ? (
            <span className="hero-origin-mark" aria-hidden="true">
              ◈
            </span>
          ) : (
            <span className="accent-pixel" />
          )}{' '}
          <span lang="" dir="auto">
            {company.name}
          </span>
        </span>
        <SectionLink section="projects">
          {copy.scroll} <PixelIcon name="arrowDown" />
        </SectionLink>
      </div>
    </section>
  )
}

function EcosystemPreview({
  company,
  projects,
}: {
  company: Company
  projects: Project[]
}) {
  const featured = filterProjects(projects, emptyFilters).slice(0, 4)
  const [hovered, setHovered] = useState<Project>()
  return (
    <div className="ecosystem-preview ecosystem-map">
      <div className="ecosystem-preview-name">
        <span
          key={hovered?.id ?? 'company'}
          className={hovered ? 'wordmark-swap masked-label' : 'masked-label'}
          lang=""
          dir="auto"
        >
          {hovered?.name ?? company.name}
        </span>
      </div>
      <div className="ecosystem-preview-links">
        {featured.map((p) => (
          <a
            key={p.id}
            href={projectHref(p.id)}
            className="ecosystem-link"
            data-tone={projectTone(p)}
            onPointerEnter={() => setHovered(p)}
            onPointerLeave={() => setHovered(undefined)}
            onFocus={() => setHovered(p)}
            onBlur={() => setHovered(undefined)}
          >
            <PixelIcon name={glyphFor(p)} />
            <span className="ecosystem-map-copy">
              <strong lang="" dir="auto">
                {p.name}
              </strong>
              <small lang="" dir="auto">
                {p.parent
                  ? `Part of ${projects.find((parent) => parent.id === p.parent)?.name ?? p.parent}`
                  : (p.category ?? statusLabel(p.status))}
              </small>
            </span>
            <PixelIcon name="arrowRight" size={12} />
          </a>
        ))}
      </div>
    </div>
  )
}

function CompanyTeaser({ site }: { site: Site }) {
  const { company, projects } = site
  const { copy } = useLocale()
  return (
    <section className="company-teaser" id="company-preview">
      <div className="company-teaser-copy">
        <p className="eyebrow">Company</p>
        <h2 lang="" dir="auto">
          {copy.about} {company.name}
          <span className="heading-dot">.</span>
        </h2>
        {company.tagline && (
          <p lang="" dir="auto">
            {company.tagline}
          </p>
        )}
        <a href="#/about" className="button secondary">
          {copy.about} <PixelIcon name="arrowRight" />
        </a>
      </div>
      <EcosystemPreview company={company} projects={projects} />
    </section>
  )
}

function AboutPage({ site, extras }: { site: Site; extras?: AboutExtras }) {
  const { company, projects } = site
  const { copy } = useLocale()
  const root = useRef<HTMLDivElement>(null)
  const team = site.showcase?.team
  const about = site.showcase?.about
  const soupCompany = Boolean(about || team)
  useScrollMotion(root, companyMotion, true, soupCompany ? 0.14 : 0)
  return (
    <div
      ref={root}
      className={
        'company-page marketing-page' +
        (soupCompany ? ' soup-about-editorial' : '')
      }
    >
      <section
        className={
          'company-hero page-intro' +
          (soupCompany ? ' company-editorial-cover' : '')
        }
      >
        <div className="company-cover-copy">
          <div className="company-cover-heading">
            <p className="eyebrow">
              Company / {copy.about} {company.name}
            </p>
            <h1 lang="" dir="auto">
              {about?.title ?? `${copy.about} ${company.name}`}
              <span className="heading-dot">.</span>
            </h1>
          </div>
          <div className="company-cover-main">
            {company.tagline && (
              <p className="company-cover-tagline" lang="" dir="auto">
                {company.tagline}
              </p>
            )}
            <div className="company-cover-actions">
              {team ? (
                <button
                  className="button primary about-team-cta"
                  lang="en"
                  aria-controls="about-team"
                  onClick={(event) => jumpTo('about-team', event.detail > 0)}
                >
                  Meet the team <PixelIcon name="arrowRight" />
                </button>
              ) : (
                <>
                  <a className="button primary" href="#/projects">
                    {copy.allProjects} <PixelIcon name="arrowRight" />
                  </a>
                  <a className="button secondary" href={docsHref()}>
                    {copy.documentation} <PixelIcon name="arrowRight" />
                  </a>
                </>
              )}
              {team && (
                <a className="button secondary" href="#/projects">
                  {copy.allProjects}
                  <PixelIcon name="arrowRight" />
                </a>
              )}
            </div>
          </div>
        </div>
        {soupCompany && extras && <extras.AboutEmblem />}
      </section>
      {company.about && (
        <section
          className={
            soupCompany
              ? 'company-mission company-mission--soup'
              : 'company-mission'
          }
        >
          <div>
            <p className="eyebrow" lang="en">
              {soupCompany ? 'Our mission' : 'Our company'}
            </p>
            <h2 lang="en">
              {about?.mission ?? 'What we do'}
              <span className="heading-dot">.</span>
            </h2>
          </div>
          <Paragraphs value={company.about} />
          {soupCompany && extras && <extras.AboutMissionWave />}
        </section>
      )}
      {team && extras ? (
        <>
          <extras.SoupTeam team={team} companyName={company.name} />
          {team.join && <extras.SoupJoin company={company} join={team.join} />}
        </>
      ) : (
        <section className="company-teaser company-ecosystem">
          <div className="company-teaser-copy">
            <p className="eyebrow">Projects</p>
            <h2>
              Our projects<span className="heading-dot">.</span>
            </h2>
            <p>
              {projects.length} {projects.length === 1 ? 'project' : 'projects'}{' '}
              in the catalogue. See what each does and where to find it.
            </p>
            <a className="button secondary" href="#/projects">
              {copy.allProjects} <PixelIcon name="arrowRight" />
            </a>
          </div>
          <EcosystemPreview company={company} projects={projects} />
        </section>
      )}
      {(company.email || company.links.length > 0) && (
        <section className="company-contact">
          <div className="company-contact-copy">
            <p className="eyebrow">Get in touch</p>
            <h2>
              Contact us<span className="heading-dot">.</span>
            </h2>
            {company.email && <CompanyEmail email={company.email} />}
          </div>
          {company.links.length > 0 && (
            <div className="company-community">
              <span className="meta-label">Community & resources</span>
              <LinkList links={company.links} icons />
            </div>
          )}
        </section>
      )}
    </div>
  )
}
const companyMotion: readonly ScrollGroup[] = [
  {
    selector:
      '.company-mission > div:first-child, .company-teaser-copy, .company-contact-copy',
    kind: 'text-mask',
  },
  {
    selector: '.company-mission > .prose, .company-community',
    kind: 'text-mask',
    delay: 70,
  },
  { selector: '.team-heading, .join-intro', kind: 'text-mask' },
  { selector: '.team-group-label', kind: 'copy' },
  { selector: '.team-founders .team-person', kind: 'panel', stagger: 75 },
  { selector: '.team-contributors .team-person', kind: 'panel', stagger: 65 },
  { selector: '.join-details', kind: 'graphic', delay: 85 },
  { selector: '.join-fit > h3, .join-fit > p', kind: 'copy' },
  { selector: '.join-fit li', kind: 'copy', stagger: 65 },
  {
    selector: '.company-page .ecosystem-preview',
    kind: 'horizontal-wipe',
    delay: 60,
  },
]

function ProjectCard({
  project,
  snapshot,
}: {
  project: Project
  snapshot?: PopularitySnapshot
}) {
  const hasPreview =
    Boolean(project.showcase?.preview) && heroScene(project).kind !== 'generic'
  return (
    <article
      className={
        'project-card showcase-project' +
        (hasPreview ? '' : ' showcase-text-only catalogue-card-compact')
      }
      data-tone={projectTone(project)}
      id={`showcase-${project.id}`}
      data-project-id={project.id}
      data-featured={project.featured === true}
    >
      <div className="project-copy">
        <div className="card-header">
          <span className="card-icon">
            <PixelIcon name={glyphFor(project)} size={22} />
          </span>
          <div className="card-badges">
            <Status project={project} />
            {project.featured && (
              <span className="featured">
                <span aria-hidden="true">✦</span> Featured
              </span>
            )}
          </div>
        </div>
        {project.category && (
          <p className="card-category" lang="" dir="auto">
            {project.category}
          </p>
        )}
        <h3 tabIndex={-1} lang="" dir="auto">
          <a href={projectHref(project.id)}>{project.name}</a>
        </h3>
        <CatalogueSummary project={project} className="card-summary" />
        {project.audience && (
          <div className="audience">
            <PixelIcon name="users" size={18} />
            <div>
              <span className="meta-label">Who it's for</span>
              <p lang="" dir="auto">
                {project.audience}
              </p>
            </div>
          </div>
        )}
        {project.status_note && (
          <p className="status-note" lang="" dir="auto">
            {project.status_note}
          </p>
        )}
        <ProjectPopularity project={project} snapshot={snapshot} />
        <a
          className="button secondary project-explore"
          href={projectHref(project.id)}
          aria-label={`Explore ${project.name}`}
        >
          Explore project <PixelIcon name="arrowRight" />
        </a>
      </div>
      {hasPreview && <ProjectPreview project={project} />}
    </article>
  )
}

function ProjectIndex({ projects }: { projects: Project[] }) {
  const [active, setActive] = useState<string>()
  const index = useRef<HTMLElement>(null)
  useEffect(() => {
    const cards = projects.flatMap((project) => {
      const node = document.getElementById(`showcase-${project.id}`)
      return node ? [{ id: project.id, node }] : []
    })
    let frame = 0
    const update = () => {
      frame = 0
      const header =
        document.querySelector('.site-header')?.getBoundingClientRect()
          .bottom ?? 0
      const indexHeight = matchMedia('(max-width: 767px)').matches
        ? (index.current?.getBoundingClientRect().height ?? 0)
        : 0
      // Use the actual visible scroll line, not percentage root margins
      // (vertical percentages in IntersectionObserver are width-relative).
      const line = header + indexHeight + 20
      let current = cards[0]?.id
      for (const card of cards) {
        if (card.node.getBoundingClientRect().top > line) break
        current = card.id
      }
      setActive(current)
    }
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [projects])
  function jump(id: string) {
    const target = document.getElementById(`showcase-${id}`)
    if (!target) return
    setActive(id)
    target.scrollIntoView({
      block: 'start',
      inline: 'nearest',
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'auto'
        : 'smooth',
    })
    target.querySelector('h3')?.focus({ preventScroll: true })
  }
  return (
    <aside
      ref={index}
      className="project-index"
      aria-label="Project navigation"
      lang="en"
    >
      <p className="meta-label">Projects //</p>
      <div className="project-index-list">
        {projects.map((project) => (
          <button
            key={project.id}
            type="button"
            data-tone={projectTone(project)}
            aria-current={
              (active ?? projects[0]?.id) === project.id
                ? 'location'
                : undefined
            }
            onClick={() => jump(project.id)}
          >
            <PixelIcon name={glyphFor(project)} size={18} />
            <span lang="" dir="auto">
              {project.name}
            </span>
            <PixelIcon name="arrowRight" />
          </button>
        ))}
      </div>
      <label className="project-jump">
        <span className="sr-only">Jump to project</span>
        <select
          value={
            projects.some((p) => p.id === active)
              ? active
              : (projects[0]?.id ?? '')
          }
          onChange={(event) => jump(event.target.value)}
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id} lang="" dir="auto">
              {p.category ? `${p.name} · ${p.category}` : p.name}
            </option>
          ))}
        </select>
      </label>
    </aside>
  )
}

function ProjectCatalogue({
  projects,
  snapshot,
}: {
  projects: Project[]
  snapshot?: PopularitySnapshot
}) {
  const { copy } = useLocale()
  const [filters, setFilters] = useState<Filters>(emptyFilters)
  const visible = filterProjects(projects, filters)
  const large = projects.length > 8
  const statuses = [...new Set(projects.map((p) => p.status))]
  const categories = [
    ...new Set(projects.flatMap((p) => (p.category ? [p.category] : []))),
  ]
  return (
    <section
      id="projects"
      className="wrap catalogue section"
      data-compact={large}
      data-preview-mode={
        projects.some((p) => p.showcase?.preview) ? 'rich' : 'summary'
      }
    >
      <div className="section-head">
        <div>
          <h2 id="projects-title" tabIndex={-1}>
            {copy.allProjects}
            <span className="heading-dot">.</span>
          </h2>
        </div>
        <span className="sr-only" role="status">
          {visible.length} projects
        </span>
      </div>
      {large && (
        <div className="catalogue-tools">
          <label>
            {copy.searchProjects}
            <input
              type="search"
              value={filters.query}
              onChange={(event) =>
                setFilters({ ...filters, query: event.target.value })
              }
            />
          </label>
          <label>
            {copy.allStatuses}
            <select
              aria-label="Filter by status"
              value={filters.status}
              onChange={(event) =>
                setFilters({ ...filters, status: event.target.value })
              }
            >
              <option value="">{copy.allStatuses}</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Category
            <select
              aria-label="Filter by category"
              value={filters.category}
              onChange={(event) =>
                setFilters({ ...filters, category: event.target.value })
              }
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
          </label>
          <button
            className="button secondary"
            type="button"
            onClick={() => setFilters(emptyFilters)}
          >
            Reset
          </button>
          <span className="catalogue-count" aria-live="polite">
            {visible.length} / {projects.length}
          </span>
        </div>
      )}
      {visible.length ? (
        <div className="project-showcase">
          <ProjectIndex projects={visible} />
          <div className="project-sequence">
            {visible.map((project) => (
              <ProjectCard
                key={project.id}
                project={project}
                snapshot={snapshot}
              />
            ))}
          </div>
        </div>
      ) : (
        <div className="state-panel" lang="en">
          <h3>
            {projects.length ? 'No matching projects' : 'No projects available'}
          </h3>
          <p>
            {projects.length
              ? 'Reset filters to see all projects.'
              : 'There are no projects in the current catalogue.'}
          </p>
        </div>
      )}
    </section>
  )
}

const showcaseMotion: readonly ScrollGroup[] = [
  {
    selector:
      '.project-copy, .company-teaser-copy, .ecosystem-dashboard > .panel-heading',
    kind: 'text-mask',
  },
  {
    selector: '.project-preview, .ecosystem-preview',
    kind: 'horizontal-wipe',
    delay: 60,
  },
]
function Home({
  site,
  story,
}: {
  site: Site
  story?: typeof HomeStoryComponents
}) {
  const root = useRef<HTMLDivElement>(null)
  useScrollMotion(root, showcaseMotion, location.hash === '#/')
  const extended = story && site.showcase?.home
  return (
    <div ref={root}>
      <Hero company={site.company} projects={site.projects} />
      <ProjectCatalogue
        projects={site.projects}
        snapshot={site.showcase?.popularity}
      />
      {extended && story && (
        <LazySectionBoundary label="workflow">
          <story.HomeWorkflow site={site} />
          <story.HomePlatform site={site} />
        </LazySectionBoundary>
      )}
      <EcosystemDashboard
        projects={site.projects}
        snapshot={site.showcase?.popularity}
      />
      {extended && story ? (
        <LazySectionBoundary label="resources">
          <story.HomeResourceCarousel site={site} />
        </LazySectionBoundary>
      ) : (
        <CompanyTeaser site={site} />
      )}
    </div>
  )
}

function NotFound({ project = false }: { project?: boolean }) {
  return (
    <div className="wrap state-panel" lang="en">
      <p className="eyebrow">404</p>
      <h1>{project ? 'Project not found' : 'Page not found'}</h1>
      <a className="button secondary" href="#/projects">
        All projects <PixelIcon name="arrowRight" />
      </a>
    </div>
  )
}

export default function App() {
  const [site, setSite] = useState<Site>()
  const [homeStory, setHomeStory] = useState<typeof HomeStoryComponents>()
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [hash, setHash] = useState(location.hash)
  const docsScope = useMemo(
    () =>
      site
        ? accessibleDocs(
            site.projects,
            site.company.links,
            site.showcase?.archive,
          )
        : new Set<string>(),
    [site],
  )
  useEffect(() => {
    const controller = new AbortController()
    setError(false)
    fetch('./site.json', { signal: controller.signal, cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Could not load content')
        return response.json()
      })
      .then(async (data: unknown) => {
        const expanded =
          document.documentElement.dataset.catalogueMode === 'expanded' &&
          data !== null &&
          typeof data === 'object' &&
          Object.hasOwn(data, 'showcase')
        const parsed = expanded
          ? (await import('./showcase-model')).parseExpandedSite(data)
          : parseSite(data)
        // Resolve expanded homepage sections with the catalogue. Showing the
        // footer before this content exists can move it thousands of pixels
        // after someone has intentionally pressed Play (notably on WebKit).
        const story = parsed.showcase?.home
          ? await import('./HomeStory').catch(() => undefined)
          : undefined
        if (!controller.signal.aborted) {
          setHomeStory(story)
          setSite(parsed)
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true)
      })
    return () => controller.abort()
  }, [attempt])
  useEffect(() => {
    const onHash = () => setHash(location.hash)
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  const route = routeFromHash(hash)
  const project =
    route.view === 'project'
      ? site?.projects.find((p) => p.id === route.id)
      : undefined
  useEffect(() => {
    if (!site) return
    const route = routeFromHash(hash)
    if (route.view !== 'docs' || !route.slug)
      document.title = project
        ? `${project.name} — ${site.company.name}`
        : route.view === 'about'
          ? `About — ${site.company.name}`
          : route.view === 'docs'
            ? 'Documentation — ' + site.company.name
            : site.company.name
    const section = route.view === 'home' && route.section
    if (window.scrollX !== 0)
      window.scrollTo({ left: 0, top: window.scrollY, behavior: 'instant' })
    if (section) {
      document.getElementById(section)?.scrollIntoView()
      document
        .getElementById(`${section}-title`)
        ?.focus({ preventScroll: true })
    } else if (hash && !(route.view === 'docs' && route.anchor)) {
      window.scrollTo(0, 0)
      document.getElementById('main')?.focus({ preventScroll: true })
    }
  }, [site, hash, project])
  return (
    <DocumentationScope.Provider value={docsScope}>
      <ProjectLinkScope.Provider value={site?.projects ?? []}>
        <div
          className="site-shell"
          data-about-editorial={
            route.view === 'about' &&
            site &&
            (site.showcase?.about || site.showcase?.team)
              ? 'true'
              : undefined
          }
        >
          <Header company={site?.company} projects={site?.projects ?? []} />
          <main id="main" tabIndex={-1}>
            {error ? (
              <div className="wrap state-panel" lang="en">
                <h1>Content unavailable</h1>
                <button
                  className="button secondary"
                  onClick={() => setAttempt((n) => n + 1)}
                >
                  Try again
                </button>
              </div>
            ) : !site ? (
              <div className="wrap state-panel" role="status">
                <span className="accent-pixel" /> Loading projects…
              </div>
            ) : route.view === 'home' ? (
              <Home site={site} story={homeStory} />
            ) : route.view === 'about' ? (
              <LazySectionBoundary label="company">
                <Suspense
                  fallback={
                    <div className="wrap state-panel" role="status">
                      Loading…
                    </div>
                  }
                >
                  {site.showcase?.about || site.showcase?.team ? (
                    <ExtendedAboutPage site={site} />
                  ) : (
                    <CoreAboutPage site={site} />
                  )}
                </Suspense>
              </LazySectionBoundary>
            ) : route.view === 'docs' ? (
              <LazySectionBoundary
                key={route.slug ?? 'docs'}
                label="documentation"
              >
                <Suspense
                  fallback={
                    <section className="wrap state-panel" role="status">
                      <h1>Loading documentation…</h1>
                    </section>
                  }
                >
                  <DocCenter
                    site={site}
                    slug={route.slug}
                    anchor={route.anchor}
                  />
                </Suspense>
              </LazySectionBoundary>
            ) : project ? (
              <LazySectionBoundary key={project.id} label="project">
                <Suspense
                  fallback={
                    <p className="wrap state-panel" role="status">
                      Loading project…
                    </p>
                  }
                >
                  <ProjectPage
                    project={project}
                    projects={site.projects}
                    snapshot={site.showcase?.popularity}
                  />
                </Suspense>
              </LazySectionBoundary>
            ) : (
              <NotFound project={route.view === 'project'} />
            )}
          </main>
          {site && (
            <Footer
              company={site.company}
              projects={site.projects}
              world={site.showcase?.decorations?.world}
              pageKey={
                route.view === 'project'
                  ? `project/${route.id}`
                  : route.view === 'docs'
                    ? `docs/${route.slug ?? ''}`
                    : route.view
              }
            />
          )}
        </div>
      </ProjectLinkScope.Provider>
    </DocumentationScope.Provider>
  )
}
