import { useContext, useEffect, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { PixelIcon, PIXEL_ICONS } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import { projectHref } from './model'
import type { Site, Project } from './model'
import { homeResources, platformExamples } from './home-story'
import { ProductMark } from './ProductMark'
import { projectTone } from './product-hero'
import type { PlatformView, PlatformExample } from './home-story'
import { useLocale } from './locale'
import { DocumentationScope, useLocalDocHref } from './docs-context'
import type { HomeShowcaseData } from './showcase-data'
import { useInViewMotion } from './motion'
import './HomeStory.css'

type Point = [number, number]
const pair = (p: Point) => p.join(',')
const diamond = (x: number, y: number, w: number, h: number): Point[] => [
  [x, y - h],
  [x + w, y],
  [x, y + h],
  [x - w, y],
]
const polygon = (points: Point[]) => points.map(pair).join(' ')
const drop = ([x, y]: Point, depth: number): Point => [x, y + depth]

/** Original Soup isometric geometry; all surfaces share a single projection. */
function Plate({
  x,
  y,
  w,
  h,
  depth = 13,
  color,
  outline = false,
  children,
}: {
  x: number
  y: number
  w: number
  h: number
  depth?: number
  color?: string
  outline?: boolean
  children?: React.ReactNode
}) {
  const [top, right, front, left] = diamond(x, y, w, h)
  return (
    <g
      className="story-plate"
      data-outline={outline}
      style={{ '--plate-color': color } as CSSProperties}
    >
      <polygon
        className="story-plate-left"
        points={polygon([left, front, drop(front, depth), drop(left, depth)])}
      />
      <polygon
        className="story-plate-right"
        points={polygon([front, right, drop(right, depth), drop(front, depth)])}
      />
      <polygon
        className="story-plate-top"
        points={polygon([top, right, front, left])}
      />
      {children}
    </g>
  )
}

function IsoIcon({
  x,
  y,
  name,
  size = 34,
}: {
  x: number
  y: number
  name: PixelIconName
  size?: number
}) {
  return (
    <g
      transform={`translate(${x} ${y}) matrix(1 .5 -1 .5 0 0) scale(${size / 16}) translate(-8 -8)`}
    >
      <path
        d={PIXEL_ICONS[name]}
        fill="currentColor"
        shapeRendering="crispEdges"
      />
    </g>
  )
}

type WorkflowFlow = 'input' | 'output'
type WorkflowWire = { path: string; flow: WorkflowFlow; index: number }

function WorkflowWires({ wires }: { wires: WorkflowWire[] }) {
  return (
    <g className="workflow-paths" fill="none" aria-hidden="true">
      {wires.map(({ path, flow, index }) => {
        const key = flow + index
        const delay = `${index * 110}ms`
        return (
          <g key={key}>
            <path d={path} />
            <path
              d={path}
              className="workflow-signal-line"
              data-flow={flow}
              style={{ '--workflow-delay': delay } as CSSProperties}
            />
            <g
              className="workflow-pulse"
              data-flow={flow}
              style={
                {
                  offsetPath: `path("${path}")`,
                  '--workflow-delay': delay,
                } as CSSProperties
              }
            >
              <rect
                x="-5"
                y="-5"
                width="10"
                height="10"
                fill="currentColor"
                opacity=".2"
                stroke="none"
              />
              <rect
                x="-2.5"
                y="-2.5"
                width="5"
                height="5"
                fill="currentColor"
                stroke="none"
              />
            </g>
          </g>
        )
      })}
    </g>
  )
}

type PlatformNode = NonNullable<HomeShowcaseData['platformNodes']>[number]

function PlatformNodeArt({ node }: { node: PlatformNode }) {
  if (node.id === 'examples') {
    return (
      <div className="platform-data-art" aria-hidden="true">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <i />
            <span />
            <span />
          </div>
        ))}
      </div>
    )
  }
  if (node.id === 'config') {
    return (
      <div className="platform-yaml-art" aria-hidden="true">
        <span>
          <b>task:</b> sft
        </span>
        <span>
          <b>data:</b>
        </span>
        <span className="yaml-indent">train: …</span>
      </div>
    )
  }
  if (node.id === 'model') {
    return (
      <svg
        className="platform-model-art"
        viewBox="0 0 120 54"
        aria-hidden="true"
      >
        {[37, 27, 17].map((y, i) => (
          <g key={y}>
            <Plate
              x={60}
              y={y}
              w={34}
              h={13}
              depth={5}
              color={node.color}
              outline={i !== 2}
            />
          </g>
        ))}
        <IsoIcon x={60} y={17} name="chip" size={16} />
      </svg>
    )
  }
  return (
    <div className="platform-adapter-art" aria-hidden="true">
      {Array.from({ length: 25 }, (_, i) => (
        <i
          key={i}
          data-filled={i % 6 === 0 || [2, 7, 11, 13, 17, 21].includes(i)}
        />
      ))}
    </div>
  )
}

const platformWires: WorkflowWire[] = [
  { path: 'M120 63 H137 V130 H150', flow: 'input', index: 0 },
  { path: 'M120 197 H137 V130 H150', flow: 'input', index: 1 },
  { path: 'M280 63 H263 V130 H250', flow: 'input', index: 2 },
  { path: 'M250 130 H263 V197 H280', flow: 'output', index: 0 },
]
const platformMobileWires: WorkflowWire[] = [
  { path: 'M90 88 V106 H150 V131', flow: 'input', index: 0 },
  { path: 'M310 88 V106 H250 V131', flow: 'input', index: 1 },
  { path: 'M90 232 V214 H150 V189', flow: 'input', index: 2 },
  { path: 'M250 189 V214 H310 V232', flow: 'output', index: 0 },
]

function PlatformWorkbench({
  view,
  nodes,
  name,
}: {
  view: PlatformView
  nodes: readonly PlatformNode[]
  name: string
}) {
  const ref = useInViewMotion()
  const { tr } = useLocale()
  return (
    <div
      className="platform-network"
      data-view={view}
      ref={ref}
      aria-label="Conceptual data, configuration and model inputs with a LoRA adapter output"
    >
      <svg
        className="platform-wires platform-wires-desktop"
        viewBox="0 0 400 260"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <WorkflowWires wires={platformWires} />
      </svg>
      <svg
        className="platform-wires platform-wires-mobile"
        viewBox="0 0 400 320"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <WorkflowWires wires={platformMobileWires} />
      </svg>
      <div className="platform-hub">
        <div className="platform-hub-pins" aria-hidden="true" />
        <img src="./brand/mark.svg" alt="" width="48" height="48" />
        <strong lang="" dir="auto">
          {name}
        </strong>
        <small>
          {view === 'install'
            ? 'SETUP'
            : view === 'config'
              ? 'CONFIG'
              : 'TRAIN'}
        </small>
      </div>
      {nodes.map((node, i) => (
        <div
          key={node.id}
          className={`platform-node platform-node-${i}`}
          data-node={node.id}
          data-active={
            view === 'config'
              ? node.id === 'examples' || node.id === 'config'
              : view === 'train'
                ? node.id === 'model' || node.id === 'adapter'
                : false
          }
          style={{ '--node-color': node.color } as CSSProperties}
        >
          <div className="platform-node-head">
            <PixelIcon name={node.icon as PixelIconName} size={15} />
            <strong>{tr(node.title)}</strong>
          </div>
          <PlatformNodeArt node={node} />
          <span className="platform-node-file">
            {node.file && tr(node.file)}
          </span>
        </div>
      ))}
    </div>
  )
}

function PlatformCodeLine({
  line,
  language,
}: {
  line: string
  language: PlatformExample['language']
}) {
  if (language === 'yaml') {
    const match = /^(\s*)([^:]+:)(.*)$/.exec(line)
    if (match)
      return (
        <>
          {match[1]}
          <span className="platform-code-key">{match[2]}</span>
          <span className="platform-code-value">{match[3]}</span>
        </>
      )
  }
  const [command, ...parts] = line.split(' ')
  return (
    <>
      <span className="platform-code-key">{command}</span>
      {parts.length > 0 && ' ' + parts.join(' ')}
    </>
  )
}

function PlatformTerminal({
  cli,
  guide,
  view,
  onViewChange,
  config,
}: {
  cli: Project
  config: HomeShowcaseData
  guide: string
  view: PlatformView
  onViewChange: (view: PlatformView) => void
}) {
  const examples = platformExamples(cli.install, config.platformExamples)
  const [copied, setCopied] = useState<'idle' | 'success' | 'error'>('idle')
  const selected =
    examples.find((example) => example.id === view) ?? examples[0]
  const { copy, tr } = useLocale()
  async function copyExample() {
    if (!selected) return
    try {
      await navigator.clipboard.writeText(selected.code)
      setCopied('success')
    } catch {
      setCopied('error')
    }
  }
  if (!selected) return null
  return (
    <div className="platform-terminal">
      <div className="platform-terminal-heading">
        <div className="platform-terminal-mark">
          <PixelIcon name="terminal" size={22} />
        </div>
        <div>
          <h3>{tr(config.platformTerminalTitle ?? 'Example workflow')}</h3>
          {config.platformTerminalDescription && (
            <p>{tr(config.platformTerminalDescription)}</p>
          )}
        </div>
      </div>
      <div className="platform-editor" data-view={view}>
        <div
          className="platform-editor-tabs"
          role="group"
          aria-label="Training example"
        >
          {examples.map((example) => (
            <button
              key={example.id}
              type="button"
              data-view={example.id}
              aria-pressed={view === example.id}
              onClick={() => {
                onViewChange(example.id)
                setCopied('idle')
              }}
            >
              {tr(example.label)}
            </button>
          ))}
        </div>
        <div className="platform-editor-toolbar">
          <span>
            <PixelIcon
              name={selected.language === 'yaml' ? 'file' : 'terminal'}
              size={14}
            />
            {selected.filename}
          </span>
          <button
            type="button"
            onClick={() => void copyExample()}
            aria-label={copy.copy}
          >
            <PixelIcon
              name={copied === 'success' ? 'check' : 'copy'}
              size={15}
            />
            {copied === 'success' ? copy.copied : 'Copy'}
          </button>
        </div>
        <pre
          className="platform-terminal-code"
          dir="ltr"
          aria-label={
            selected.language === 'yaml'
              ? 'Example YAML configuration excerpt'
              : 'Example shell commands'
          }
        >
          <code>
            {selected.code.split('\n').map((line, i) => (
              <span className="platform-code-line" key={i}>
                <span className="platform-code-prefix" aria-hidden="true">
                  {selected.language === 'yaml' ? i + 1 : '$'}
                </span>
                <span>
                  <PlatformCodeLine line={line} language={selected.language} />
                </span>
              </span>
            ))}
          </code>
        </pre>
        <div className="platform-editor-note" role="status">
          {copied === 'error'
            ? copy.copyFailed
            : copied === 'success'
              ? copy.copied
              : ''}
        </div>
      </div>
      <a href={guide} className="button secondary">
        {tr(
          guide.startsWith('#/docs/')
            ? 'Read archived guide'
            : 'Read the guide',
        )}{' '}
        <PixelIcon
          name={guide.startsWith('#') ? 'arrowRight' : 'arrowUpRight'}
        />
      </a>
    </div>
  )
}

// Layout adapted from Vite+ Fullstack2Col.vue (MIT).
// Copyright notice: public/licenses/VitePlus-MIT.txt.
export function HomePlatform({ site }: { site: Site }) {
  const [view, setView] = useState<PlatformView>('config')
  const { tr, language } = useLocale()
  const config = site.showcase?.home
  const cli = site.projects.find(
    (project) => project.id === config?.platformProjectId,
  )
  const start = cli?.links.find((link) => link.label === 'Get started')
  const localStart = useLocalDocHref(start?.url ?? '')
  if (!cli || !config || !config.platformExamples?.length) return null
  return (
    <section
      className="home-story-frame wrap platform-section"
      lang={language}
      aria-labelledby="home-platform-title"
    >
      <header className="story-heading">
        <div>
          <p className="eyebrow">{tr('Local training')}</p>
          <h2 id="home-platform-title">
            {tr(config.platformTitle ?? cli.name)}
            <span className="heading-dot">.</span>
          </h2>
        </div>
        <p>
          {tr(
            config.platformDescription ??
              cli.tagline ??
              cli.summary ??
              cli.name,
          )}
        </p>
      </header>
      <div className="platform-grid">
        <article className="platform-connect">
          <div className="platform-copy">
            <h3>{tr(config.platformConnectTitle ?? 'Workflow')}</h3>
            {config.platformConnectDescription && (
              <p>{tr(config.platformConnectDescription)}</p>
            )}
          </div>
          <PlatformWorkbench
            view={view}
            nodes={config.platformNodes ?? []}
            name={cli.name}
          />
        </article>
        <article className="platform-local">
          <div className="platform-copy">
            <h3>{tr(config.platformLocalTitle ?? 'Resources')}</h3>
            {config.platformLocalDescription && (
              <p>{tr(config.platformLocalDescription)}</p>
            )}
          </div>
          <div className="platform-techs">
            {(config.platformTechs ?? []).map(({ icon, label }) => (
              <span key={label}>
                <PixelIcon name={icon as PixelIconName} size={21} />
                {label}
              </span>
            ))}
          </div>
          <PlatformTerminal
            cli={cli}
            config={config}
            view={view}
            onViewChange={setView}
            guide={localStart ?? projectHref(cli.id)}
          />
        </article>
      </div>
    </section>
  )
}

export function HomeResourceCarousel({ site }: { site: Site }) {
  const { projects } = site
  const scope = useContext(DocumentationScope)
  const resources = homeResources(projects, scope).slice(0, 12)
  const viewport = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const [settled, setSettled] = useState(0)
  const settleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  )
  useEffect(() => () => clearTimeout(settleTimer.current), [])
  const { copy, language, tr, dataText } = useLocale()
  const trackId = useId()
  if (!resources.length) return null
  function select(index: number) {
    const root = viewport.current
    const card = root?.children[index] as HTMLElement | undefined
    if (!root || !card) return
    const left =
      card.getBoundingClientRect().left -
      root.getBoundingClientRect().left +
      root.scrollLeft -
      (root.clientWidth - card.clientWidth) / 2
    root.scrollTo({
      left,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
    setActive(index)
  }
  function sync() {
    const root = viewport.current
    if (!root) return
    const center = root.getBoundingClientRect().left + root.clientWidth / 2
    let closest = 0
    let distance = Infinity
    Array.from(root.children).forEach((card, i) => {
      const rect = card.getBoundingClientRect()
      const target = Math.max(
        0,
        Math.min(
          root.scrollWidth - root.clientWidth,
          root.scrollLeft + rect.left + rect.width / 2 - center,
        ),
      )
      const d = Math.abs(target - root.scrollLeft)
      if (d < distance) {
        distance = d
        closest = i
      }
    })
    setActive(closest)
    clearTimeout(settleTimer.current)
    settleTimer.current = setTimeout(() => setSettled(closest), 150)
  }
  return (
    <section
      className="home-story-frame wrap resources-section"
      lang={language}
      aria-labelledby="home-resource-title"
    >
      <div className="resource-sidebar">
        <div className="resource-copy">
          <p className="eyebrow">{tr('Explore')}</p>
          <h2 id="home-resource-title">
            {tr('Guides & resources')}
            <span className="heading-dot">.</span>
          </h2>
          <a href="#/docs" className="button secondary">
            <span lang={language} dir="auto">
              {copy.documentation}
            </span>
            <PixelIcon name="arrowRight" />
          </a>
        </div>
        <div className="resource-index-label">
          <PixelIcon name="file" size={18} />
          <span>
            {String(resources.length).padStart(2, '0')} / {tr('Resources')}
          </span>
        </div>
      </div>
      <div
        className="resource-carousel"
        aria-label={tr('Project documentation and resources')}
        aria-roledescription="carousel"
      >
        <div
          className="resource-track"
          id={trackId}
          ref={viewport}
          onScroll={sync}
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return
            if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
              event.preventDefault()
              select(
                Math.max(
                  0,
                  Math.min(
                    resources.length - 1,
                    active + (event.key === 'ArrowRight' ? 1 : -1),
                  ),
                ),
              )
            }
          }}
        >
          {resources.map((resource, i) => {
            const external = !resource.href.startsWith('#')
            return (
              <a
                key={resource.href}
                className="resource-card"
                data-tone={projectTone(resource.project)}
                href={resource.href}
                target={external ? '_blank' : undefined}
                rel={external ? 'noopener noreferrer' : undefined}
              >
                <div className="resource-art" aria-hidden="true">
                  <span className="resource-art-index">
                    {site.company.name.toUpperCase()} /{' '}
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <ProductMark project={resource.project} />
                </div>
                <div className="resource-card-copy">
                  <div className="meta-label">
                    {tr(resource.category)}
                    {resource.archived ? ' / ' + tr('Archived guide') : ''}
                  </div>
                  <h3 lang="" dir="auto">
                    {dataText(resource.title)}
                  </h3>
                  <p lang="" dir="auto">
                    {resource.project.name}
                  </p>
                  <PixelIcon
                    name={external ? 'arrowUpRight' : 'arrowRight'}
                    size={17}
                  />
                </div>
              </a>
            )
          })}
        </div>
        <p className="sr-only" role="status" aria-live="polite">
          {tr('Resource {current} of {total}')
            .replace('{current}', String(settled + 1))
            .replace('{total}', String(resources.length))}
        </p>
        <div className="resource-controls" hidden={resources.length < 2}>
          <div className="resource-dots" aria-label={tr('Select slide')}>
            {resources.map((resource, i) => (
              <button
                key={resource.href}
                type="button"
                aria-label={tr('Show {title}').replace('{title}', () =>
                  dataText(resource.title),
                )}
                aria-current={active === i ? 'true' : undefined}
                aria-controls={trackId}
                onClick={() => select(i)}
              >
                <span />
              </button>
            ))}
          </div>
          <div className="resource-arrows">
            <button
              type="button"
              disabled={active === 0}
              aria-label={tr('Previous resource')}
              onClick={() => select(active - 1)}
            >
              <span className="resource-prev">
                <PixelIcon name="arrowRight" size={18} />
              </span>
            </button>
            <button
              type="button"
              disabled={active >= resources.length - 1}
              aria-label={tr('Next resource')}
              onClick={() => select(active + 1)}
            >
              <PixelIcon name="arrowRight" size={18} />
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
