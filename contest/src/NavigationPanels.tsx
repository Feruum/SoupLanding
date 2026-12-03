import type { MouseEvent } from 'react'
import type { Company, Project } from './model'
import { filterProjects, projectHref, safeHref } from './model'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { CatalogueSummary, Status } from './CatalogueContent'
import { ProductMark } from './ProductMark'
import { projectTone } from './product-hero'
import { docsHref } from './docs-routing'
import { useLocale } from './locale'
import './NavigationMenu.css'

const emptyFilters = { query: '', status: '', category: '' }
type ChooseNavigation = (event: MouseEvent<HTMLAnchorElement>) => void

export function MobileNavigationPanel({
  company,
  projects,
  mobileProjectsOpen,
  onToggleProjects,
  chooseNavigation,
}: {
  company?: Company
  projects: Project[]
  mobileProjectsOpen: boolean
  onToggleProjects: () => void
  chooseNavigation: ChooseNavigation
}) {
  const { copy, tr, dataText } = useLocale()
  return (
    <nav className="mobile-navigation" aria-label={tr('Mobile navigation')}>
      <button
        type="button"
        className="mobile-nav-row mobile-projects-toggle"
        aria-expanded={mobileProjectsOpen}
        aria-controls="mobile-project-list"
        onClick={onToggleProjects}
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
              location.hash === projectHref(project.id) ? 'page' : undefined
            }
          >
            <span className="mobile-project-icon">
              <ProductMark project={project} />
            </span>
            <span className="mobile-project-text">
              <strong lang="" dir="auto">
                {project.name}
              </strong>
              {project.category && (
                <small className="mobile-project-category" lang="" dir="auto">
                  {dataText(project.category)}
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
          aria-current={location.hash.startsWith('#/docs') ? 'page' : undefined}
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
  )
}

export function DesktopNavigationPanel({
  projects,
  chooseNavigation,
  onPointerEnter,
  onPointerLeave,
}: {
  projects: Project[]
  chooseNavigation: ChooseNavigation
  onPointerEnter: () => void
  onPointerLeave: () => void
}) {
  const { copy, dataText } = useLocale()
  return (
    <div
      className="mega-menu"
      id="products-menu"
      onPointerEnter={onPointerEnter}
      onPointerLeave={(event) => {
        if (event.pointerType === 'mouse') onPointerLeave()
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
                  <ProductMark project={project} />
                </span>
                <PixelIcon name="arrowRight" />
              </div>
              <strong lang="" dir="auto">
                {project.name}
              </strong>
              <CatalogueSummary project={project} short />
              <Status project={project} />
              {project.status_note && (
                <small className="status-note" lang="" dir="auto">
                  {dataText(project.status_note)}
                </small>
              )}
            </a>
          ))}
        </div>
      </div>
    </div>
  )
}
