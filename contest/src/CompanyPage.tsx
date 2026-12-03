import { useRef, useState } from 'react'
import type { Company, Project, Site } from './model'
import { filterProjects, projectHref } from './model'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { ProductMark } from './ProductMark'
import { projectTone } from './product-hero'
import { CompanyEmail, LinkList, Paragraphs } from './CatalogueContent'
import { useLocale } from './locale'
import { jumpTo } from './motion'
import { docsHref } from './docs-routing'
import { useScrollMotion } from '../../src/soup/motion/useScrollMotion'
import type { ScrollGroup } from '../../src/soup/motion/scroll-motion'
import type * as CompanyPeopleComponents from './CompanyPeople'
import type * as AboutEditorialComponents from './AboutEditorial'
import './PageIntro.css'
import './CompanyPreview.css'
import './DetailLayout.css'
import './CompanyMotion.css'

const emptyFilters = { query: '', status: '', category: '' }

export type AboutExtras = Pick<
  typeof AboutEditorialComponents,
  'AboutEmblem' | 'AboutMissionWave'
> &
  Pick<typeof CompanyPeopleComponents, 'SoupTeam' | 'SoupJoin'>
function EcosystemPreview({
  company,
  projects,
}: {
  company: Company
  projects: Project[]
}) {
  const featured = filterProjects(projects, emptyFilters).slice(0, 4)
  const { copy, dataText, statusText } = useLocale()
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
            <ProductMark project={p} />
            <span className="ecosystem-map-copy">
              <strong lang="" dir="auto">
                {p.name}
              </strong>
              <small lang="" dir="auto">
                {p.parent
                  ? `${copy.partOf} ${projects.find((parent) => parent.id === p.parent)?.name ?? p.parent}`
                  : p.category
                    ? dataText(p.category)
                    : statusText(p.status)}
              </small>
            </span>
            <PixelIcon name="arrowRight" size={12} />
          </a>
        ))}
      </div>
    </div>
  )
}

export default function AboutPage({
  site,
  extras,
}: {
  site: Site
  extras?: AboutExtras
}) {
  const { company, projects } = site
  const { copy, tr, dataText } = useLocale()
  const root = useRef<HTMLDivElement>(null)
  const team = site.showcase?.team
  const about = site.showcase?.about
  const description = about?.description ?? company.about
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
              {copy.company} / {copy.about} {company.name}
            </p>
            <h1 lang="" dir="auto">
              {about?.title
                ? dataText(about.title)
                : `${copy.about} ${company.name}`}
              <span className="heading-dot">.</span>
            </h1>
          </div>
          <div className="company-cover-main">
            {company.tagline && (
              <p className="company-cover-tagline" lang="" dir="auto">
                {dataText(company.tagline)}
              </p>
            )}
            <div className="company-cover-actions">
              {team ? (
                <button
                  className="button primary about-team-cta"
                  dir="auto"
                  aria-controls="about-team"
                  onClick={(event) => jumpTo('about-team', event.detail > 0)}
                >
                  {tr('Meet the team')} <PixelIcon name="arrowRight" />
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
      {description && (
        <section
          className={
            soupCompany
              ? 'company-mission company-mission--soup'
              : 'company-mission'
          }
        >
          <div>
            <p className="eyebrow" dir="auto">
              {tr(soupCompany ? 'Our mission' : 'Our company')}
            </p>
            <h2 dir="auto">
              {about?.mission ? dataText(about.mission) : tr('What we do')}
              <span className="heading-dot">.</span>
            </h2>
          </div>
          <Paragraphs value={description} />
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
              {tr('Contact us')}
              <span className="heading-dot">.</span>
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
