import { safeHref } from './model.ts'
import { localResourceHref, isArchiveHref } from './docs-routing.ts'
import type { Project } from './model'
import type { HomeShowcaseData } from './showcase-data'
import type { PixelIconName } from '../../src/soup/PixelIcon'

/** Render only the relationships actually supplied by the current catalogue. */
export function homeModules(
  projects: readonly Project[],
  config?: HomeShowcaseData,
) {
  return (config?.modules ?? []).flatMap((module) => {
    const project = projects.find((p) => p.id === module.projectId)
    return project
      ? [{ ...module, icon: module.icon as PixelIconName, project }]
      : []
  })
}

export type HomeModule = ReturnType<typeof homeModules>[number]
export type HomeResource = {
  project: Project
  title: string
  href: string
  category: string
  archived: boolean
}

/** Small catalogues can have one visual plane per real tool, never ghosts. */
export function portfolioProjects(projects: readonly Project[]): Project[] {
  return projects.length >= 2 && projects.length <= 4 ? [...projects] : []
}

/** A configured small portfolio is a complete project index only when every
 * supplied record has an explicit module. Generic and strict input still has
 * the full, unabridged catalogue. */
export function portfolioIsProjectIndex(
  projects: readonly Project[],
  config?: HomeShowcaseData,
): boolean {
  const layers = portfolioProjects(projects)
  const moduleIds = new Set(
    homeModules(projects, config).map((module) => module.project.id),
  )
  return (
    layers.length > 0 && layers.every((project) => moduleIds.has(project.id))
  )
}

export function homeResources(
  projects: readonly Project[],
  scope?: ReadonlySet<string>,
): HomeResource[] {
  const sorted = [...projects].sort((a, b) =>
    (b.updated ?? '').localeCompare(a.updated ?? ''),
  )
  const resources: HomeResource[] = []
  const seen = new Set<string>()
  for (const project of sorted) {
    for (const link of project.links) {
      if (!['docs', 'site', 'paper'].includes(link.kind ?? '') || !link.label)
        continue
      const local = scope
        ? localResourceHref(link.url, scope, projects)
        : undefined
      const href = local ?? safeHref(link.url)
      if (!href || href.startsWith('#/projects/') || seen.has(href)) continue
      seen.add(href)
      resources.push({
        project,
        href,
        title: link.label,
        category:
          link.kind === 'paper'
            ? 'Research'
            : link.kind === 'site'
              ? 'Website'
              : 'Documentation',
        archived: isArchiveHref(href),
      })
    }
  }
  return resources
}

export type PlatformView = 'install' | 'config' | 'train'
export type PlatformExample = {
  id: PlatformView
  label: string
  filename: string
  language: 'shell' | 'yaml'
  code: string
}

/** The install command is authoritative; optional examples come from runtime data. */
export function platformExamples(
  install?: string,
  examples: readonly PlatformExample[] = [],
): PlatformExample[] {
  return examples.map((example) =>
    example.id === 'install' && install
      ? { ...example, code: [install, example.code].filter(Boolean).join('\n') }
      : example,
  )
}
