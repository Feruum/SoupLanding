import { PixelIcon } from '../../src/soup/PixelIcon'
import { CommunityIcon } from './CommunityIcon'
import type { CommunityIconName } from './community-icons'
import { communityIcon } from './community-icons'
import { useLocalResourceHref } from './docs-context'
import { isArchiveHref } from './docs-routing'
import { safeHref } from './model'
import { cataloguePresentation } from './presentation-copy'
import { useLocale } from './locale'
import type { DataLink, Project } from './model'

export function Paragraphs({
  value,
  className,
}: {
  value?: string
  className?: string
}) {
  const { dataText, language } = useLocale()
  if (!value) return null
  const localized = dataText(value)
  return (
    <div className={className ?? 'prose'}>
      {localized
        .split(/\n\s*\n/)
        .filter((p) => p.trim())
        .map((paragraph, i) => (
          <p lang={localized === value ? '' : language} dir="auto" key={i}>
            {paragraph}
          </p>
        ))}
    </div>
  )
}

export function CatalogueSummary({
  project,
  className,
  short = false,
}: {
  project: Project
  className?: string
  short?: boolean
}) {
  const { language, dictionary } = useLocale()
  const summary = cataloguePresentation(project, language, short, dictionary)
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
  const { statusText, language } = useLocale()
  const known = ['released', 'beta', 'in_development', 'archived'].includes(
    project.status,
  )
  return (
    <span
      className={compact ? 'status status-compact' : 'status'}
      data-status={known ? project.status : 'other'}
    >
      <span className="status-pixel" aria-hidden="true" />
      <span lang={known ? language : ''} dir="auto">
        {statusText(project.status)}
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
  icon?: CommunityIconName
}) {
  const localDoc = useLocalResourceHref(link.url)
  const href = localDoc ?? safeHref(link.url)
  const { tr, dataText, language } = useLocale()
  const label = dataText(link.label || link.kind || link.url)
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
        {icon && <CommunityIcon name={icon} />}
        <span>
          <span lang="" dir="auto">
            {label}
          </span>
          {isArchiveHref(localDoc) && (
            <small className="archive-link-label" lang={language}>
              {tr('Archived guide')}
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

export function CompanyEmail({ email }: { email: string }) {
  const href = safeHref(`mailto:${email}`)
  return href ? (
    <a className="text-link" href={href} lang="" dir="auto">
      {email}
    </a>
  ) : (
    <span lang="" dir="auto">
      {email}
    </span>
  )
}
