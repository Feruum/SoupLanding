import type { Project } from './model'
import { projectHref, safeHref } from './model'
import { hasRecordedLayerMeasurement, projectTone } from './product-hero'
import { ProductMark } from './ProductMark'
import { ExternalLink, Paragraphs } from './CatalogueContent'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { useLocale } from './locale'

/** Lead with numbers; complete source context is one explicit disclosure away. */
export function HomeEvidence({ projects }: { projects: Project[] }) {
  const { copy, tr, dataText } = useLocale()
  const records =
    projects.length <= 8 ? projects.filter((p) => p.highlights.length) : []
  if (!records.length) return null
  return (
    <section
      className="home-evidence wrap"
      aria-labelledby="home-evidence-title"
    >
      <header className="portfolio-heading evidence-heading">
        <div>
          <p className="eyebrow" lang="en">
            {tr('Evidence')}
          </p>
          <h2 id="home-evidence-title" dir="auto">
            {copy.evidenceTitle}
            <span className="heading-dot">.</span>
          </h2>
        </div>
      </header>
      <div className="home-evidence-grid">
        {records.map((project) => {
          const measurement = hasRecordedLayerMeasurement(project)
            ? project.showcase?.measurement
            : undefined
          const links = project.links.filter(
            (link) =>
              (link.kind === 'paper' || link.kind === 'docs') &&
              safeHref(link.url),
          )
          return (
            <article
              key={project.id}
              className="home-evidence-card"
              data-tone={projectTone(project)}
            >
              <div className="evidence-product">
                <ProductMark project={project} />
                <h3 lang="" dir="auto">
                  {project.name}
                </h3>
              </div>
              <dl className="evidence-facts">
                {project.highlights.map((highlight, index) => (
                  <div key={index}>
                    <dt lang="" dir="auto">
                      {highlight.label && dataText(highlight.label)}
                    </dt>
                    <dd lang="" dir="auto">
                      {highlight.value}
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="evidence-sources">
                <a className="evidence-details" href={projectHref(project.id)}>
                  <span dir="auto">{copy.exploreProject}</span>
                  <span className="sr-only">: {project.name}</span>
                  <PixelIcon name="arrowRight" size={15} />
                </a>
              </div>
              {(project.description || links.length > 0) && (
                <details className="evidence-disclosure">
                  <summary dir="auto">{copy.evidenceSources}</summary>
                  {measurement && (
                    <p className="evidence-scope" lang="en">
                      {measurement.scope}
                    </p>
                  )}
                  <Paragraphs
                    value={project.description}
                    className="evidence-context"
                  />
                  <div className="evidence-sources">
                    {links.map((link, index) => (
                      <ExternalLink link={link} key={index} />
                    ))}
                  </div>
                </details>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
