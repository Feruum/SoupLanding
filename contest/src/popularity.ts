import type { Project } from './model.ts'

export type DownloadPoint = { date: string; downloads: number }
export type DownloadMetric = {
  url: string
  source: string
  points: DownloadPoint[]
  weekly: number
  monthly: number
}
export type RepositoryMetric = {
  url: string
  source: string
  stars: number
  forks: number
  contributors?: number
}
export type PopularitySnapshot = {
  retrievedAt: string
  downloads: DownloadMetric[]
  repositories: RepositoryMetric[]
}
export type DownloadMode = 'cumulative' | 'daily'

function sourceKey(raw: string, kind: 'pypi' | 'github') {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return undefined
    if (kind === 'pypi' && url.hostname === 'pypi.org') {
      const match = /^\/project\/([\w.-]+)\/?$/.exec(url.pathname)
      return match?.[1].toLowerCase().replace(/[-_.]+/g, '-')
    }
    if (kind === 'github' && url.hostname === 'github.com') {
      const match = /^\/([\w.-]+\/[\w.-]+)\/?$/.exec(url.pathname)
      return match?.[1].toLowerCase().replace(/\.git$/, '')
    }
  } catch {
    /* Unknown or malformed links cannot receive a snapshot. */
  }
  return undefined
}

/** Observed popularity is attached to a current project's explicit public link. */
export function projectPopularity(
  project: Project,
  snapshot: PopularitySnapshot,
) {
  const downloads = new Set(
    project.links
      .filter((l) => l.kind === 'download')
      .map((l) => sourceKey(l.url, 'pypi'))
      .filter(Boolean),
  )
  const repositories = new Set(
    project.links
      .filter((l) => l.kind === 'github')
      .map((l) => sourceKey(l.url, 'github'))
      .filter(Boolean),
  )
  return {
    downloads: snapshot.downloads.filter((metric) =>
      downloads.has(sourceKey(metric.url, 'pypi')),
    ),
    repositories: snapshot.repositories.filter((metric) =>
      repositories.has(sourceKey(metric.url, 'github')),
    ),
  }
}

export function cataloguePopularity(
  projects: readonly Project[],
  snapshot: PopularitySnapshot,
) {
  const downloads = new Map<string, DownloadMetric & { project: Project }>()
  const repositories = new Map<
    string,
    RepositoryMetric & { project: Project }
  >()
  for (const project of projects) {
    const matches = projectPopularity(project, snapshot)
    for (const item of matches.downloads)
      if (!downloads.has(item.url))
        downloads.set(item.url, { ...item, project })
    for (const item of matches.repositories)
      if (!repositories.has(item.url))
        repositories.set(item.url, { ...item, project })
  }
  return {
    downloads: [...downloads.values()],
    repositories: [...repositories.values()],
  }
}

export function downloadSeries(
  points: readonly DownloadPoint[],
  mode: DownloadMode,
) {
  let total = 0
  return points.map((point) => {
    total += point.downloads
    return {
      date: point.date,
      time: Date.parse(`${point.date}T00:00:00Z`),
      daily: point.downloads,
      value: mode === 'cumulative' ? total : point.downloads,
    }
  })
}
