import { useEffect } from 'react'
import type { Site } from './model'
import { PortfolioStack } from './PortfolioStack'
import { HomeEvidence } from './HomeEvidence'
import { EcosystemDashboard, ProjectMetricRows } from './PopularityPanel'
import './HomeMetrics.css'
import './HomePanels.css'

/** Supplemental sections are loaded together, after the catalogue is usable. */
export default function HomePanels({
  site,
  portfolioIndex,
}: {
  site: Site
  portfolioIndex: boolean
}) {
  useEffect(() => {
    if (!portfolioIndex || location.hash !== '#/projects') return
    document.getElementById('projects')?.scrollIntoView()
    document.getElementById('projects-title')?.focus({ preventScroll: true })
  }, [portfolioIndex])
  const metrics = (
    <>
      <EcosystemDashboard
        projects={site.projects}
        snapshot={site.showcase?.popularity}
      />
      <ProjectMetricRows
        projects={site.projects}
        snapshot={site.showcase?.popularity}
      />
    </>
  )
  return (
    <>
      {portfolioIndex && metrics}
      <PortfolioStack
        projects={site.projects}
        companyName={site.company.name}
        home={site.showcase?.home}
        asProjectIndex={portfolioIndex}
      />
      <HomeEvidence projects={site.projects} />
      {!portfolioIndex && metrics}
    </>
  )
}
