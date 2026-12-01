import { parseSite } from './model.ts'
import type { Site } from './model'
import { normalizeShowcaseData } from './showcase-data.ts'

/** Opt-in only; the strict parser and its initial bundle never need this module. */
export function parseExpandedSite(input: unknown): Site {
  const site = parseSite(input)
  const raw = (input as Record<string, unknown>).showcase
  const normalized = normalizeShowcaseData(raw, site.projects)
  if (!normalized) return site
  const { projects, ...global } = normalized
  return {
    ...site,
    showcase: global,
    projects: site.projects.map((project) =>
      Object.hasOwn(projects, project.id)
        ? { ...project, showcase: projects[project.id] }
        : project,
    ),
  }
}
