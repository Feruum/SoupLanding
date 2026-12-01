import { projectHref, safeHref } from './model.ts'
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
  updated?: string
}

export function homeResources(
  projects: readonly Project[],
  scope?: ReadonlySet<string>,
): HomeResource[] {
  const sorted = [...projects].sort((a, b) =>
    (b.updated ?? '').localeCompare(a.updated ?? ''),
  )
  const resources: HomeResource[] = sorted.map((project) => ({
    project,
    title: project.name,
    href: projectHref(project.id),
    category: project.category ?? 'Project',
    updated: project.updated,
  }))
  const seen = new Set(resources.map((resource) => resource.href))
  for (const project of projects) {
    for (const link of project.links) {
      if (!['docs', 'site'].includes(link.kind ?? '') || !link.label) continue
      const href = scope
        ? localResourceHref(link.url, scope, projects)
        : safeHref(link.url)
      if (!href || seen.has(href)) continue
      seen.add(href)
      resources.push({
        project,
        href,
        title: link.label,
        category: isArchiveHref(href) ? 'Archived guide' : 'Documentation',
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
