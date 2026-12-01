import { projectHref } from './model.ts'
import type { DataLink, Project } from './model'
import type { ArchiveDescriptor } from './showcase-data'
import slugs from './docs-slugs.json' with { type: 'json' }

const known = new Set(slugs)
export const soupZeroGuideSlug = 'soup-zero-guide'
export const soupZeroGuideSource = 'https://trysoup.dev/zero/guide'

function canonicalSoupUrl(raw: string): URL | undefined {
  try {
    const url = new URL(raw)
    if (url.origin === 'https://trysoup.dev' && !url.username && !url.password)
      return url
  } catch {
    /* not a Soup page */
  }
  return undefined
}

function isZeroGuide(raw: string): boolean {
  return canonicalSoupUrl(raw)?.pathname.replace(/\/+$/, '') === '/zero/guide'
}

function hasZeroGuide(project: Project): boolean {
  return (
    project.showcase?.guideSlug === soupZeroGuideSlug &&
    project.links.some((link) => link.kind === 'docs' && isZeroGuide(link.url))
  )
}

export function localProjectHref(
  raw: string,
  projects: readonly Project[],
): string | undefined {
  if (canonicalSoupUrl(raw)?.pathname.replace(/\/+$/, '') !== '/zero')
    return undefined
  const project = projects.find(
    (project) =>
      hasZeroGuide(project) &&
      project.links.some(
        (link) =>
          link.kind === 'site' &&
          canonicalSoupUrl(link.url)?.pathname.replace(/\/+$/, '') === '/zero',
      ),
  )
  return project ? projectHref(project.id) : undefined
}

export function isArchiveHref(href?: string): boolean {
  return Boolean(
    href?.startsWith('#/docs/') &&
    !href.startsWith('#/docs/' + soupZeroGuideSlug),
  )
}

export function docsHref(slug?: string, anchor?: string): string {
  return (
    '#/docs' +
    (slug ? '/' + slug : '') +
    (slug && anchor ? '#' + encodeURIComponent(anchor) : '')
  )
}
/** Only preserved documentation URLs become offline hash routes. */
export function sourceDocSlug(raw: string): string | undefined {
  if (isZeroGuide(raw)) return soupZeroGuideSlug
  const url = canonicalSoupUrl(raw)
  const match = /^\/docs\/([a-z0-9-]+)\/?$/.exec(url?.pathname ?? '')
  return match && known.has(match[1]) ? match[1] : undefined
}
export function localDocumentationHref(
  raw: string,
  scope?: ReadonlySet<string>,
): string | undefined {
  const slug = sourceDocSlug(raw)
  if (!slug || !scope?.has(slug)) return undefined
  const hash = new URL(raw).hash.slice(1)
  try {
    return docsHref(slug, hash ? decodeURIComponent(hash) : undefined)
  } catch {
    return docsHref(slug)
  }
}

/** A local archive is offered only by the runtime data, never inferred from a project ID. */
export function accessibleDocs(
  projects: readonly Project[],
  _companyLinks: readonly DataLink[] = [],
  archive?: ArchiveDescriptor,
): Set<string> {
  const scope = new Set<string>()
  if (
    archive &&
    projects.some((project) => project.id === archive.projectId) &&
    archive.sourceUrl.replace(/\/+$/, '') === 'https://trysoup.dev/docs'
  ) {
    for (const slug of archive.slugs) if (known.has(slug)) scope.add(slug)
  }
  if (projects.some(hasZeroGuide)) scope.add(soupZeroGuideSlug)
  return scope
}

export function localResourceHref(
  raw: string,
  scope: ReadonlySet<string>,
  projects: readonly Project[],
): string | undefined {
  if (
    scope.size &&
    canonicalSoupUrl(raw)?.pathname.replace(/\/+$/, '') === '/docs'
  )
    return docsHref()
  return localDocumentationHref(raw, scope) ?? localProjectHref(raw, projects)
}
