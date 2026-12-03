import { cataloguePresentation } from './presentation-copy'
import {
  createElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import type { MouseEvent, ReactNode } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { docManifest, loadDocument } from '../../src/soup/docs/documents'
import type { DocPage } from '../../src/soup/docs/documents'
import { searchDocuments, searchWords } from '../../src/soup/docs/search'
import type { SearchIndex } from '../../src/soup/docs/search'
import { safeHref, projectHref } from './model'
import type { Site } from './model'
import type { ArchiveDescriptor } from './showcase-data'
import {
  docsHref,
  localProjectHref,
  localResourceHref,
  isArchiveHref,
  soupZeroGuideSlug,
} from './docs-routing'
import {
  DocumentationScope,
  ProjectLinkScope,
  useLocalResourceHref,
} from './docs-context'
import zeroGuideJson from '../data/soup-zero-guide.json'
import { projectTone } from './product-hero'
import { useLocale } from './locale'
import './DocCenter.css'

const zeroGuide = zeroGuideJson as DocPage
const manifest = {
  ...docManifest,
  documents: [
    ...docManifest.documents,
    {
      slug: zeroGuide.slug,
      title: zeroGuide.title,
      description: zeroGuide.description,
      headings: zeroGuide.headings.length,
      codeBlocks: zeroGuide.blocks.filter((block) => block.kind === 'code')
        .length,
      sourceSha256: zeroGuide.sourceSha256,
    },
  ],
  navigation: [
    {
      title: 'Soup Zero',
      links: [{ slug: zeroGuide.slug, title: zeroGuide.title, version: '' }],
    },
    ...docManifest.navigation,
  ],
}
const zeroGuideWords = searchWords(
  zeroGuide.title +
    ' ' +
    zeroGuide.description +
    ' ' +
    zeroGuide.blocks
      .map((block) =>
        block.kind === 'html'
          ? block.html.replace(/<[^>]*>/g, ' ')
          : block.code,
      )
      .join(' '),
)

const documentIndex = new Map(
  manifest.documents.map((doc, index) => [doc.slug, index]),
)
let cachedIndex: SearchIndex | undefined
let pendingIndex: Promise<SearchIndex> | undefined

function useDocSearch(query: string) {
  const [index, setIndex] = useState(cachedIndex)
  useEffect(() => {
    if (!query.trim() || index) return
    let alive = true
    pendingIndex ??= import('../../src/soup/docs/search-index.json')
      .then((module) => (cachedIndex = module.default))
      .catch((error) => {
        pendingIndex = undefined
        throw error
      })
    pendingIndex
      .then((value) => {
        if (alive) setIndex(value)
      })
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [query, index])
  const words = searchWords(query)
  const matches = useMemo(
    () => (index ? searchDocuments(index, query) : null),
    [index, query],
  )
  return (slug: string) => {
    if (!words.length) return true
    if (slug === soupZeroGuideSlug)
      return words.every((word) =>
        zeroGuideWords.some((item) => item.startsWith(word)),
      )
    const position = documentIndex.get(slug)
    if (position === undefined) return false
    if (matches) return matches.has(position)
    const doc = manifest.documents[position]
    const haystack = searchWords(
      doc.title + ' ' + doc.slug + ' ' + doc.description,
    )
    return words.every((word) => haystack.some((item) => item.startsWith(word)))
  }
}
function ResourceLink({ url, label }: { url: string; label: string }) {
  const { tr, dataText, language } = useLocale()
  const local = useLocalResourceHref(url)
  const href = local ?? safeHref(url)
  if (!href)
    return (
      <span className="docs-disabled" lang="" dir="auto">
        {dataText(label)}
      </span>
    )
  return (
    <a
      className="docs-resource-link"
      href={href}
      target={local || href.startsWith('mailto:') ? undefined : '_blank'}
      rel="noopener noreferrer"
    >
      <span lang="" dir="auto">
        {dataText(label)}
        {isArchiveHref(local) && (
          <small className="archive-link-label" lang={language}>
            {tr('Archived guide')}
          </small>
        )}
      </span>
      <PixelIcon name={local ? 'arrowRight' : 'arrowUpRight'} size={14} />
    </a>
  )
}

function DocsOverview({ site, scope }: { site: Site; scope: Set<string> }) {
  const { copy, language, tr, statusText, dictionary } = useLocale()
  const [query, setQuery] = useState('')
  const searchInput = useRef<HTMLInputElement>(null)
  const searching = Boolean(query.trim())
  const matches = useDocSearch(query)
  const archive = site.showcase?.archive
  const docs = manifest.documents.filter(
    (doc) => scope.has(doc.slug) && matches(doc.slug),
  )
  const remaining = new Map(docs.map((doc) => [doc.slug, doc]))
  const groups = manifest.navigation.flatMap((group) => {
    const entries = group.links.flatMap((link) => {
      const doc = remaining.get(link.slug)
      if (!doc) return []
      remaining.delete(link.slug)
      return [doc]
    })
    return entries.length ? [{ title: group.title, entries }] : []
  })
  if (remaining.size)
    groups.push({
      title: 'Additional references',
      entries: [...remaining.values()],
    })
  const firstSteps = [
    ['getting-started', 'Install'],
    ['configuration', 'Configure'],
    ['training', 'Train'],
    ['soup-ship', 'Check'],
    ['serving', 'Run'],
  ].filter(([slug]) => scope.has(slug))
  return (
    <div className="documentation-center">
      <section
        className="docs-intro"
        dir={language === 'ar' ? 'rtl' : undefined}
      >
        <h1>
          {copy.documentation}
          <span className="heading-dot">.</span>
        </h1>
        {!!scope.size && (
          <div className="docs-overview-search" role="search" lang={language}>
            <PixelIcon name="search" size={18} />
            <label className="docs-search">
              <span className="sr-only">{copy.docsSearch}</span>
              <input
                ref={searchInput}
                type="search"
                dir={query ? 'auto' : undefined}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={copy.docsSearch}
                aria-controls="docs-library"
              />
            </label>
            {query && (
              <button
                type="button"
                className="docs-search-clear"
                aria-label={tr('Clear search')}
                lang={language}
                onClick={() => {
                  setQuery('')
                  searchInput.current?.focus()
                }}
              >
                <PixelIcon name="close" size={16} />
              </button>
            )}
          </div>
        )}
        {!!scope.size && !searching && (
          <div className="docs-intro-actions" lang={language}>
            {scope.has('getting-started') && (
              <a className="button primary" href={docsHref('getting-started')}>
                {tr('Archived quickstart')} · v{archive?.version}{' '}
                <PixelIcon name="arrowRight" />
              </a>
            )}
            {scope.has(soupZeroGuideSlug) && (
              <a
                className="button secondary"
                href={docsHref(soupZeroGuideSlug)}
              >
                {tr('Soup Zero guide')} <PixelIcon name="arrowRight" />
              </a>
            )}
            <button
              type="button"
              className="button secondary"
              onClick={() => {
                const library = document.getElementById('docs-library')
                library?.scrollIntoView({
                  block: 'start',
                  behavior: matchMedia('(prefers-reduced-motion: reduce)')
                    .matches
                    ? 'instant'
                    : 'smooth',
                })
                library?.querySelector('h2')?.focus({ preventScroll: true })
              }}
            >
              {language === 'en'
                ? `Browse ${scope.size} guides`
                : `${tr('Browse guides')} (${scope.size})`}{' '}
              <PixelIcon name="arrowDown" />
            </button>
          </div>
        )}
      </section>
      {!searching && (
        <section className="docs-projects" aria-label={tr('Project resources')}>
          {site.projects.map((project) => {
            const links = project.links.filter((link) =>
              ['docs', 'paper', 'github', 'site', 'download', 'video'].includes(
                link.kind ?? '',
              ),
            )
            return (
              <article
                className="docs-project"
                data-tone={projectTone(project)}
                key={project.id}
              >
                <div className="docs-project-heading">
                  <a href={projectHref(project.id)} lang="" dir="auto">
                    {project.name}
                  </a>
                  <span lang="" dir="auto">
                    {statusText(project.status)}
                  </span>
                </div>
                {project.summary && (
                  <p lang="" dir="auto">
                    {cataloguePresentation(project, language, true, dictionary)}
                  </p>
                )}
                <div className="docs-resource-links">
                  {links.length ? (
                    links.map((link, i) => (
                      <ResourceLink
                        key={i}
                        url={link.url}
                        label={link.label || link.kind || link.url}
                      />
                    ))
                  ) : (
                    <p lang={language}>{tr('No documentation available.')}</p>
                  )}
                </div>
              </article>
            )
          })}
        </section>
      )}
      {!!scope.size && (
        <section className="docs-library" id="docs-library" lang={language}>
          <div className="docs-library-head">
            <h2 tabIndex={-1}>
              {tr(searching ? 'Search results' : 'Documentation library')}
              <span className="heading-dot">.</span>
            </h2>
          </div>
          {firstSteps.length > 0 && !query.trim() && (
            <div className="docs-learning-path">
              <p className="eyebrow">{tr('Start here')}</p>
              {firstSteps.map(([slug, label]) => (
                <a
                  className="button secondary"
                  href={docsHref(slug)}
                  key={slug}
                >
                  {tr(label)}
                  <PixelIcon name="arrowRight" size={14} />
                </a>
              ))}
            </div>
          )}
          <p className="docs-results-count" role="status">
            {docs.length} of {scope.size} guides
          </p>
          <div className="docs-library-list" lang="en">
            {groups.map((group) => (
              <div className="docs-library-group" key={group.title}>
                <h3 className="docs-library-group-title">{group.title}</h3>
                {group.entries.map((doc) => (
                  <a href={docsHref(doc.slug)} key={doc.slug}>
                    <span className="docs-slug">/{doc.slug}</span>
                    <div>
                      <h3>{doc.title}</h3>
                      <p>{doc.description}</p>
                    </div>
                    <PixelIcon name="arrowRight" size={16} />
                  </a>
                ))}
              </div>
            ))}
            {!docs.length && (
              <p className="docs-no-results">
                {tr(
                  'No matching guides. Try a project name or a shorter search.',
                )}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  )
}

const allowedTags = new Set(
  'h1 h2 h3 h4 h5 h6 p ul ol li code pre strong em b i blockquote table thead tbody tfoot tr td th span div nav a hr br details summary dl dt dd sup sub kbd mark'.split(
    ' ',
  ),
)
const discardTags = new Set([
  'script',
  'style',
  'iframe',
  'object',
  'embed',
  'form',
  'input',
  'button',
  'meta',
  'link',
  'img',
  'video',
  'audio',
  'svg',
])
function articleLink(
  raw: string,
  doc: DocPage,
  scope: Set<string>,
  projects: readonly Site['projects'][number][],
): string | undefined {
  if (raw.startsWith('#')) {
    try {
      return docsHref(doc.slug, decodeURIComponent(raw.slice(1)))
    } catch {
      return docsHref(doc.slug)
    }
  }
  const source = raw.replaceAll('__DOCS_BASE__', 'https://trysoup.dev/docs')
  let absolute: string
  try {
    absolute = new URL(source, doc.source).href
  } catch {
    return undefined
  }
  return localResourceHref(absolute, scope, projects) ?? safeHref(absolute)
}
function DocTable({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [scrollable, setScrollable] = useState(false)
  useLayoutEffect(() => {
    const wrapper = ref.current
    const table = wrapper?.querySelector('table')
    if (!wrapper || !table) return
    const update = () =>
      setScrollable(wrapper.scrollWidth > wrapper.clientWidth + 1)
    update()
    const observer =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(update)
        : undefined
    observer?.observe(wrapper)
    observer?.observe(table)
    return () => observer?.disconnect()
  }, [])
  return (
    <div
      ref={ref}
      className="docs-table-scroll"
      tabIndex={scrollable ? 0 : undefined}
      role={scrollable ? 'region' : undefined}
      aria-label={scrollable ? 'Scrollable table' : undefined}
    >
      {children}
    </div>
  )
}

/** Render saved documentation as a small allowlist of inert React elements.
 * No raw HTML from site.json, executable attributes or auto-loaded remote assets. */
function DocHtml({
  html,
  doc,
  scope,
}: {
  html: string
  doc: DocPage
  scope: Set<string>
}) {
  const projects = useContext(ProjectLinkScope)
  const children = useMemo(() => {
    const parsed = new DOMParser().parseFromString(html, 'text/html')
    function render(node: Node, key: string): ReactNode {
      if (node.nodeType === Node.TEXT_NODE) return node.textContent
      if (node.nodeType !== Node.ELEMENT_NODE) return null
      const element = node as Element
      const tag = element.tagName.toLowerCase()
      if (discardTags.has(tag)) return null
      // The upstream archive includes the same fundraising footer on every page.
      // Keep the preserved article data, but omit that duplicate external CTA.
      if (
        tag === 'div' &&
        element.querySelector('a[href="https://trysoup.dev/support"]') &&
        element.textContent?.startsWith(
          'Soup is free and Apache-2.0. If it saved you a training run',
        )
      )
        return null
      const content = Array.from(element.childNodes).map((child, i) =>
        render(child, key + '-' + i),
      )
      if (!allowedTags.has(tag)) return content
      const props: Record<string, unknown> = { key }
      const id = element.getAttribute('id')
      if (id) props.id = id
      const title = element.getAttribute('title')
      if (title) props.title = title
      if (tag === 'a') {
        const href = articleLink(
          element.getAttribute('href') ?? '',
          doc,
          scope,
          projects,
        )
        if (href) {
          props.href = href
          if (!href.startsWith('#') && !href.startsWith('mailto:')) {
            props.target = '_blank'
            props.rel = 'noopener noreferrer'
          }
        }
      }
      if (tag === 'th') {
        const headerScope = element.getAttribute('scope')
        if (
          headerScope &&
          ['row', 'col', 'rowgroup', 'colgroup'].includes(headerScope)
        )
          props.scope = headerScope
      }
      if (tag === 'td' || tag === 'th') {
        for (const attr of ['colspan', 'rowspan']) {
          const raw = element.getAttribute(attr)
          if (raw && /^\d{1,2}$/.test(raw))
            props[attr === 'colspan' ? 'colSpan' : 'rowSpan'] = Number(raw)
        }
      }
      if (tag === 'ol') {
        const start = element.getAttribute('start')
        if (start && /^\d{1,5}$/.test(start)) props.start = Number(start)
      }
      if (tag === 'table')
        return (
          <DocTable key={key}>{createElement(tag, props, ...content)}</DocTable>
        )
      return createElement(tag, props, ...content)
    }
    return Array.from(parsed.body.childNodes).map((node, i) =>
      render(node, String(i)),
    )
  }, [html, doc, scope, projects])
  return <div className="docs-html-block">{children}</div>
}
function DocCode({ code, language }: { code: string; language: string }) {
  const { copy, language: interfaceLanguage } = useLocale()
  const [feedback, setFeedback] = useState(false)
  const [failed, setFailed] = useState(false)
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code)
      setFeedback(true)
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }
  return (
    <div className="docs-code-block">
      <div>
        <span>{language || 'terminal'}</span>
        <button
          type="button"
          lang={interfaceLanguage}
          onClick={() => void copyCode()}
        >
          <PixelIcon name={feedback ? 'check' : 'copy'} size={14} />
          {feedback ? copy.copied : copy.copy}
        </button>
      </div>
      <pre dir="ltr" tabIndex={0}>
        <code>{code}</code>
      </pre>
      {failed && (
        <p role="status" lang={interfaceLanguage}>
          {copy.copyFailed}
        </p>
      )}
    </div>
  )
}
function DocNav({
  scope,
  slug,
  onSelect,
}: {
  scope: Set<string>
  slug: string
  onSelect: (event: MouseEvent<HTMLAnchorElement>) => void
}) {
  const { copy, language: interfaceLanguage } = useLocale()
  const [query, setQuery] = useState('')
  const matches = useDocSearch(query)
  const visibleCount = [...scope].filter(matches).length
  return (
    <nav
      aria-label="Documentation navigation"
      className="docs-reader-nav"
      lang="en"
    >
      <a href={docsHref()} className="docs-nav-back" lang={interfaceLanguage}>
        <PixelIcon name="arrowDown" size={13} />
        {copy.documentation}
      </a>
      <label className="docs-search" lang={interfaceLanguage}>
        <span className="sr-only">{copy.docsSearch}</span>
        <input
          type="search"
          dir={query ? 'auto' : interfaceLanguage === 'ar' ? 'rtl' : undefined}
          placeholder={copy.docsSearch}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <p className="docs-results-count" role="status">
        {visibleCount} guides
      </p>
      {!visibleCount && <p className="docs-no-results">No matching guides.</p>}
      {manifest.navigation.map((group) => {
        const links = group.links.filter(
          (link) => scope.has(link.slug) && matches(link.slug),
        )
        return (
          links.length > 0 && (
            <div className="docs-nav-group" key={group.title}>
              <p>{group.title}</p>
              <ul>
                {links.map((link) => (
                  <li key={link.slug}>
                    <a
                      href={docsHref(link.slug)}
                      onClick={onSelect}
                      aria-current={slug === link.slug ? 'page' : undefined}
                    >
                      {link.title}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )
        )
      })}
    </nav>
  )
}

function DocReader({
  slug,
  anchor,
  scope,
  archive,
}: {
  slug: string
  anchor?: string
  scope: Set<string>
  archive?: ArchiveDescriptor
}) {
  const { copy } = useLocale()
  const projects = useContext(ProjectLinkScope)
  const zeroProject = localProjectHref('https://trysoup.dev/zero', projects)
  const [doc, setDoc] = useState<DocPage>()
  const [error, setError] = useState<'unsupported' | 'load' | null>(null)
  const [missingAnchor, setMissingAnchor] = useState(false)
  const [repeatAnchor, setRepeatAnchor] = useState(0)
  const [navOpen, setNavOpen] = useState(false)
  const navToggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!navOpen) return
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      if (document.querySelector('.mobile-menu-toggle[aria-expanded="true"]'))
        return
      setNavOpen(false)
      navToggle.current?.focus({ preventScroll: true })
    }
    document.addEventListener('keydown', escape)
    return () => document.removeEventListener('keydown', escape)
  }, [navOpen])
  useEffect(() => {
    let alive = true
    setDoc(undefined)
    setError(null)
    setNavOpen(false)
    if (!scope.has(slug)) {
      setError('unsupported')
      return
    }
    ;(slug === soupZeroGuideSlug
      ? Promise.resolve(zeroGuide)
      : loadDocument(slug)
    )
      .then((value) => {
        if (alive) setDoc(value)
      })
      .catch(() => {
        if (alive) setError('load')
      })
    return () => {
      alive = false
    }
  }, [slug, scope])
  useLayoutEffect(() => {
    if (!doc || doc.slug !== slug) return
    document.title = doc.title + ' — Documentation'
    setMissingAnchor(false)
    if (anchor) {
      // Commit the collapsed sticky panel before the heading is positioned.
      setNavOpen(false)
      const frame = requestAnimationFrame(() => {
        const target = document.getElementById(anchor)
        if (target && target.closest('.docs-article')) {
          target.tabIndex = -1
          target.focus({ preventScroll: true })
          target.scrollIntoView({
            block: 'start',
            inline: 'nearest',
            behavior: 'instant',
          })
        } else {
          setMissingAnchor(true)
          window.scrollTo({ top: 0 })
          document.getElementById('main')?.focus({ preventScroll: true })
        }
      })
      return () => cancelAnimationFrame(frame)
    }
  }, [doc, anchor, slug, repeatAnchor])
  useEffect(() => {
    if (error) document.title = 'Documentation unavailable'
  }, [error])
  if (error)
    return (
      <section className="docs-empty" lang="en">
        <h1>
          {error === 'load'
            ? 'Could not load guide'
            : 'Documentation unavailable'}
        </h1>
        {error === 'load' && (
          <button className="button primary" onClick={() => location.reload()}>
            Reload guide
          </button>
        )}
        <a className="button secondary" href={docsHref()}>
          All documentation <PixelIcon name="arrowRight" />
        </a>
      </section>
    )
  if (!doc || doc.slug !== slug)
    return (
      <section className="docs-empty" role="status" lang="en">
        <h1>Loading documentation…</h1>
      </section>
    )
  return (
    <div
      className="docs-reader"
      onClick={(event) => {
        if (
          !anchor ||
          event.defaultPrevented ||
          event.metaKey ||
          event.ctrlKey ||
          event.shiftKey ||
          event.altKey ||
          !(event.target instanceof Element)
        )
          return
        const href = event.target.closest('a[href]')?.getAttribute('href')
        if (href === location.hash && href === docsHref(slug, anchor)) {
          // Selecting an already-current hash does not dispatch hashchange.
          event.preventDefault()
          setRepeatAnchor((value) => value + 1)
        }
      }}
    >
      <div className="docs-reader-navigation">
        <div className="docs-mobile-bar" lang="en">
          <button
            ref={navToggle}
            type="button"
            aria-expanded={navOpen}
            aria-controls="documentation-sidebar"
            onClick={() => setNavOpen(!navOpen)}
          >
            {navOpen ? 'Close guides' : 'Browse guides'}{' '}
            <PixelIcon name="arrowDown" />
          </button>
          <a href={docsHref()}>All guides</a>
        </div>
        <aside
          className={'docs-reader-sidebar' + (navOpen ? ' is-open' : '')}
          id="documentation-sidebar"
        >
          <DocNav
            scope={scope}
            slug={slug}
            onSelect={(event) => {
              if (
                !navOpen ||
                event.metaKey ||
                event.ctrlKey ||
                event.shiftKey ||
                event.altKey
              )
                return
              setNavOpen(false)
              if (event.currentTarget.getAttribute('href') === location.hash) {
                event.preventDefault()
                window.scrollTo({ top: 0, behavior: 'instant' })
                document.getElementById('main')?.focus({ preventScroll: true })
              }
            }}
          />
        </aside>
      </div>
      <div className="docs-reader-main">
        <div className="docs-reader-meta">
          <div title={doc.title}>
            <a href={docsHref()}>{copy.documentation}</a> /{' '}
            <span>{doc.title}</span>
          </div>
          {slug === soupZeroGuideSlug && zeroProject && (
            <a href={zeroProject}>
              Soup Zero <PixelIcon name="arrowRight" size={13} />
            </a>
          )}
        </div>
        <p className="docs-article-date" lang="en">
          {slug === soupZeroGuideSlug
            ? 'Desktop app · closed testing'
            : `Archived guide${archive?.version ? ` · v${archive.version}` : ''}`}
        </p>
        {missingAnchor && (
          <p role="status" lang="en">
            Heading not found. Showing the beginning of this guide.
          </p>
        )}
        {!!doc.headings.length && (
          <details className="docs-inline-toc" lang="en">
            <summary>On this page</summary>
            <ul>
              {doc.headings.map((heading) => (
                <li key={heading.id}>
                  <a href={docsHref(slug, heading.id)}>{heading.title}</a>
                </li>
              ))}
            </ul>
          </details>
        )}
        <article
          className="docs-article"
          data-long-title={doc.title.length > 110}
          lang="en"
          dir="ltr"
          aria-label={doc.title}
        >
          {doc.blocks.map((block, index) =>
            block.kind === 'code' ? (
              <DocCode
                code={block.code}
                language={block.language}
                key={index}
              />
            ) : (
              <DocHtml html={block.html} doc={doc} scope={scope} key={index} />
            ),
          )}
          <p className="docs-article-date">
            Source:{' '}
            <a
              href={safeHref(doc.source)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Official documentation
            </a>
          </p>
        </article>
      </div>
      <aside className="docs-reader-toc" lang="en" aria-label="On this page">
        <p>ON THIS PAGE //</p>
        <ul>
          {doc.headings.map((heading) => (
            <li key={heading.id} data-level={heading.level}>
              <a
                aria-current={anchor === heading.id ? 'location' : undefined}
                href={docsHref(slug, heading.id)}
              >
                {heading.title}
              </a>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  )
}

export default function DocCenter({
  site,
  slug,
  anchor,
}: {
  site: Site
  slug?: string
  anchor?: string
}) {
  const scope = useContext(DocumentationScope)
  return slug ? (
    <DocReader
      slug={slug}
      anchor={anchor}
      scope={scope}
      archive={site.showcase?.archive}
    />
  ) : (
    <DocsOverview site={site} scope={scope} />
  )
}
