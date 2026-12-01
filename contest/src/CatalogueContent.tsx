import { PixelIcon } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import { communityIcon } from './community-icons'
import { useLocalResourceHref } from './docs-context'
import { isArchiveHref } from './docs-routing'
import { catalogueSummary, safeHref, statusLabel } from './model'
import type { DataLink, Project } from './model'

const categoryGlyphs: Record<string, PixelIconName> = {
  'developer tool': 'terminal',
  research: 'layers',
  'desktop app': 'monitor',
  security: 'shield',
  service: 'network',
}

export function glyphFor(project: Project): PixelIconName {
  const category = project.category?.toLowerCase() ?? ''
  return Object.hasOwn(categoryGlyphs, category)
    ? categoryGlyphs[category]
    : 'layers'
}

export function Paragraphs({
  value,
  className,
}: {
  value?: string
  className?: string
}) {
  if (!value) return null
  return (
    <div className={className ?? 'prose'}>
      {value
        .split(/\n\s*\n/)
        .filter((p) => p.trim())
        .map((paragraph, i) => (
          <p lang="" dir="auto" key={i}>
            {paragraph}
          </p>
        ))}
    </div>
  )
}

export function CatalogueSummary({
  project,
  className,
}: {
  project: Project
  className?: string
}) {
  const summary = catalogueSummary(project)
  return summary ? (
    <p className={className} lang="" dir="auto">
      {summary}
    </p>
  ) : null
}

export function Status({
  project,
  compact = false,
}: {
  project: Project
  compact?: boolean
}) {
  const known = ['released', 'beta', 'in_development', 'archived'].includes(
    project.status,
  )
  return (
    <span
      className={compact ? 'status status-compact' : 'status'}
      data-status={known ? project.status : 'other'}
    >
      <span className="status-pixel" aria-hidden="true" />
      <span lang={known ? 'en' : ''} dir="auto">
        {statusLabel(project.status)}
      </span>
    </span>
  )
}

export function ExternalLink({
  link,
  showKind = false,
  icon,
}: {
  link: DataLink
  showKind?: boolean
  icon?: PixelIconName
}) {
  const localDoc = useLocalResourceHref(link.url)
  const href = localDoc ?? safeHref(link.url)
  const label = link.label || link.kind || link.url
  if (!href)
    return (
      <span className="disabled-link" title="This address cannot be opened">
        <span lang="" dir="auto">
          {label}
        </span>
        {showKind && link.kind && link.kind !== label && (
          <small lang="" dir="auto">
            {link.kind}
          </small>
        )}
        {link.url && label !== link.url && (
          <small lang="" dir="auto">
            {link.url}
          </small>
        )}
      </span>
    )
  return (
    <a
      className="data-link"
      href={href}
      target={localDoc || href.startsWith('mailto:') ? undefined : '_blank'}
      rel="noopener noreferrer"
    >
      <span className={icon ? 'data-link-identity' : undefined}>
        {icon && <PixelIcon name={icon} className="community-platform-icon" />}
        <span>
          <span lang="" dir="auto">
            {label}
          </span>
          {isArchiveHref(localDoc) && (
            <small className="archive-link-label" lang="en">
              Archived guide
            </small>
          )}
          {showKind && link.kind && link.kind !== label && (
            <small lang="" dir="auto">
              {link.kind}
            </small>
          )}
        </span>
      </span>
      <PixelIcon name={localDoc ? 'arrowRight' : 'arrowUpRight'} />
    </a>
  )
}

export function LinkList({
  links,
  showKind = false,
  icons = false,
}: {
  links: DataLink[]
  showKind?: boolean
  icons?: boolean
}) {
  if (!links.length) return null
  return (
    <div className="link-list">
      {links.map((link, i) => (
        <ExternalLink
          key={i}
          link={link}
          showKind={showKind}
          icon={icons ? communityIcon(link.url) : undefined}
        />
      ))}
    </div>
  )
}
