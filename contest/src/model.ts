import type { ProjectShowcaseData, SiteShowcaseData } from './showcase-data'

/** The runtime data contract. Missing optional fields are normalized once. */
export type DataLink = { kind?: string; label?: string; url: string }
export type Highlight = { value?: string; label?: string }
export type Feature = { title?: string; text?: string }
export type Company = {
  name: string
  tagline?: string
  about?: string
  email?: string
  links: DataLink[]
}
export type Project = {
  id: string
  name: string
  status: string
  tagline?: string
  summary?: string
  description?: string
  audience?: string
  status_note?: string
  category?: string
  tags: string[]
  license?: string
  install?: string
  links: DataLink[]
  highlights: Highlight[]
  features: Feature[]
  image?: string
  parent?: string
  featured?: boolean
  updated?: string
  showcase?: ProjectShowcaseData
}
export type Site = {
  company: Company
  projects: Project[]
  showcase?: SiteShowcaseData
}

type RecordValue = Record<string, unknown>
const record = (value: unknown): RecordValue =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as RecordValue)
    : {}
const list = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
const text = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() ? value : undefined
const links = (value: unknown): DataLink[] =>
  list(value).flatMap((item) => {
    const v = record(item),
      url = text(v.url)
    const kind = text(v.kind),
      label = text(v.label)
    return url || kind || label ? [{ kind, label, url: url ?? '' }] : []
  })

/** Strict competition contract. Additional fields are never inspected here. */
export function parseSite(input: unknown): Site {
  const root = record(input),
    company = record(root.company),
    name = text(company.name)
  if (!name || !Array.isArray(root.projects))
    throw new Error('Missing company or project list')
  const seen = new Set<string>()
  const projects = root.projects.flatMap((item): Project[] => {
    const p = record(item)
    const id = text(p.id),
      name = text(p.name),
      status = text(p.status)
    if (!id || !name || !status || !/^[a-z0-9-]+$/.test(id) || seen.has(id))
      return []
    seen.add(id)
    return [
      {
        id,
        name,
        status,
        tagline: text(p.tagline),
        summary: text(p.summary),
        description: text(p.description),
        audience: text(p.audience),
        status_note: text(p.status_note),
        category: text(p.category),
        tags: [
          ...new Set(list(p.tags).flatMap((t) => (text(t) ? [text(t)!] : []))),
        ],
        license: text(p.license),
        install: text(p.install),
        links: links(p.links),
        highlights: list(p.highlights).flatMap((item) => {
          const h = record(item),
            value = text(h.value),
            label = text(h.label)
          return value || label ? [{ value, label }] : []
        }),
        features: list(p.features).flatMap((item) => {
          const f = record(item),
            title = text(f.title),
            textValue = text(f.text)
          return title || textValue ? [{ title, text: textValue }] : []
        }),
        image: text(p.image),
        parent: text(p.parent),
        featured: typeof p.featured === 'boolean' ? p.featured : undefined,
        updated: text(p.updated),
      },
    ]
  })
  return {
    company: {
      name,
      tagline: text(company.tagline),
      about: text(company.about),
      email: text(record(company.contact).email),
      links: links(company.links),
    },
    projects,
  }
}

export function safeHref(value: string): string | undefined {
  const trimmed = value.trim()
  if (!/^(https?:\/\/[^/]|mailto:.+)/i.test(trimmed)) return undefined
  try {
    const url = new URL(trimmed)
    return ['http:', 'https:', 'mailto:'].includes(url.protocol)
      ? url.href
      : undefined
  } catch {
    return undefined
  }
}

export type ImageResource =
  | { kind: 'local'; src: string }
  | { kind: 'external'; href: string }
  | { kind: 'unavailable' }
/** The bundle contains only these images. Missing paths must not trigger network errors. */
export function imageResource(
  value: string,
  local: readonly string[],
): ImageResource {
  const href = safeHref(value)
  if (href && /^https?:/.test(href)) return { kind: 'external', href }
  const reference = value.trim()
  if (/^([a-z][a-z\d+.-]*:|[\\/])/i.test(reference))
    return { kind: 'unavailable' }
  // Resolve relative segments just as a static server would. Only a file in
  // the build manifest can become an image source.
  const base = 'https://bundle.invalid/catalogue/'
  try {
    const url = new URL(reference, base)
    if (url.href.startsWith(base)) {
      const path = decodeURIComponent(url.pathname.slice('/catalogue/'.length))
      if (local.includes(path)) {
        const src = path.split('/').map(encodeURIComponent).join('/')
        return { kind: 'local', src: `./${src}${url.search}${url.hash}` }
      }
    }
  } catch {
    // Malformed paths follow the same display fallback as missing files.
  }
  return { kind: 'unavailable' }
}

export type Route =
  | { view: 'home'; section?: 'projects' }
  | { view: 'about' }
  | { view: 'docs'; slug?: string; anchor?: string }
  | { view: 'project'; id: string }
  | { view: 'not-found' }
export function routeFromHash(hash: string): Route {
  if (!hash || hash === '#/' || hash === '#') return { view: 'home' }
  if (hash === '#/projects') return { view: 'home', section: 'projects' }
  if (hash === '#/about' || hash === '#/about/') return { view: 'about' }
  if (hash === '#/docs' || hash === '#/docs/') return { view: 'docs' }
  const doc = /^#\/docs\/([a-z0-9-]+)\/?(?:#([^#]{1,512}))?$/.exec(hash)
  if (doc) {
    try {
      return {
        view: 'docs',
        slug: doc[1],
        ...(doc[2] ? { anchor: decodeURIComponent(doc[2]) } : {}),
      }
    } catch {
      return { view: 'not-found' }
    }
  }
  const match = /^#\/projects\/([a-z0-9-]+)\/?$/.exec(hash)
  return match ? { view: 'project', id: match[1] } : { view: 'not-found' }
}
export const projectHref = (id: string) => `#/projects/${id}`

export function catalogueSummary(project: Project): string | undefined {
  return (
    project.summary ??
    project.tagline ??
    project.description?.trim().split(/\r?\n\s*\n/, 1)[0]
  )
}

const statusLabels = new Map([
  ['released', 'Released'],
  ['beta', 'Beta'],
  ['in_development', 'In development'],
  ['archived', 'Archived'],
])
export const statusLabel = (status: string) =>
  statusLabels.get(status) ?? status
const priority = (status: string) =>
  [...statusLabels.keys()].indexOf(status) < 0
    ? 4
    : [...statusLabels.keys()].indexOf(status)
export type Filters = { query: string; status: string; category: string }
export function filterProjects(
  projects: readonly Project[],
  filters: Filters,
): Project[] {
  const query = filters.query.trim().toLocaleLowerCase()
  return projects
    .filter(
      (p) =>
        (!filters.status || p.status === filters.status) &&
        (!filters.category || p.category === filters.category) &&
        (!query ||
          [
            p.name,
            p.tagline,
            catalogueSummary(p),
            p.audience,
            p.category,
            ...p.tags,
          ]
            .filter(Boolean)
            .join(' ')
            .toLocaleLowerCase()
            .includes(query)),
    )
    .sort(
      (a, b) =>
        priority(a.status) - priority(b.status) ||
        Number(!!b.featured) - Number(!!a.featured),
    )
}
export function relatedProjects(
  project: Project,
  projects: readonly Project[],
) {
  return {
    parent: projects.find(
      (p) => p.id === project.parent && p.id !== project.id,
    ),
    children: projects.filter(
      (p) => p.parent === project.id && p.id !== project.id,
    ),
  }
}

/** Counts derived exclusively from the current catalogue. No traffic estimates. */
export function ecosystemMetrics(projects: readonly Project[]) {
  const counts = new Map<string, number>()
  const githubLinks = new Set<string>()
  let features = 0
  for (const project of projects) {
    counts.set(project.status, (counts.get(project.status) ?? 0) + 1)
    features += project.features.length
    for (const link of project.links)
      if (link.kind === 'github') {
        const url = safeHref(link.url)
        if (url) githubLinks.add(url)
      }
  }
  return {
    total: projects.length,
    released: counts.get('released') ?? 0,
    features,
    githubLinks: githubLinks.size,
    statuses: [...counts]
      .sort(([a], [b]) => priority(a) - priority(b))
      .map(([status, count]) => ({ status, count })),
  }
}
