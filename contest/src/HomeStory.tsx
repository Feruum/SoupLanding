import { useContext, useId, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { PixelIcon, PIXEL_ICONS } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import { projectHref } from './model'
import type { Site, Project } from './model'
import { homeModules, homeResources, platformExamples } from './home-story'
import type { HomeModule, PlatformView, PlatformExample } from './home-story'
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

const desktopWires: WorkflowWire[] = [
  { path: 'M117 142 L316 241 L466 166', flow: 'input', index: 0 },
  { path: 'M192 258 L318 321 L466 247', flow: 'input', index: 1 },
  { path: 'M109 363 L222 420 L445 308', flow: 'input', index: 2 },
  { path: 'M604 156 L760 78 L891 144', flow: 'output', index: 0 },
  { path: 'M667 226 L793 163 L953 243', flow: 'output', index: 1 },
  { path: 'M663 279 L798 347 L890 301 L967 340', flow: 'output', index: 2 },
]
const mobileWires: WorkflowWire[] = [60, 180, 300].flatMap((x, index) => [
  { path: `M${x} 99 V112 L180 145`, flow: 'input' as const, index },
  { path: `M180 232 L${x} 260 V272`, flow: 'output' as const, index },
])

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

function WorkflowChip({
  x,
  y,
  label,
  icon,
  color,
  w = 50,
  flow,
  index = 0,
}: {
  x: number
  y: number
  label: string
  icon: PixelIconName
  color: string
  w?: number
  flow: WorkflowFlow
  index?: number
}) {
  return (
    <g>
      <g
        className="workflow-node-plate"
        data-flow={flow}
        style={{ '--workflow-delay': `${index * 110}ms` } as CSSProperties}
      >
        <Plate x={x} y={y} w={w} h={w / 2} depth={9} color={color}>
          <IsoIcon x={x} y={y} name={icon} size={24} />
        </Plate>
      </g>
      <text
        className="workflow-node-label"
        x={x}
        y={y + w / 2 + 28}
        textAnchor="middle"
      >
        {label}
      </text>
    </g>
  )
}

function WorkflowCore({
  modules,
  patternId,
  companyName,
}: {
  modules: HomeModule[]
  patternId: string
  companyName: string
}) {
  return (
    <g>
      <Plate x={530} y={294} w={205} h={103} depth={22} color="#9b4a2f">
        <polygon
          points={polygon(diamond(530, 294, 186, 93))}
          fill={`url(#${patternId})`}
        />
      </Plate>
      <g className="workflow-core-top">
        <Plate x={530} y={215} w={193} h={96} depth={23} color="#d16e42">
          {modules.map((module, i) => {
            const positions = [
              [530, 146],
              [599, 183],
              [461, 183],
              [530, 220],
            ]
            const [x, y] = positions[i]
            return (
              <g
                key={module.kind}
                className="workflow-core-module"
                style={{ '--workflow-delay': `${i * 110}ms` } as CSSProperties}
              >
                <Plate
                  x={x}
                  y={y + 21}
                  w={62}
                  h={31}
                  depth={8}
                  color={module.color}
                >
                  <IsoIcon x={x} y={y + 21} name={module.icon} size={27} />
                </Plate>
              </g>
            )
          })}
          <text
            x="530"
            y="299"
            className="workflow-core-label"
            textAnchor="middle"
          >
            {companyName.toUpperCase()}
          </text>
        </Plate>
      </g>
    </g>
  )
}

function MobileWorkflowDiagram({
  modules,
  config,
  companyName,
}: {
  modules: HomeModule[]
  config: HomeShowcaseData
  companyName: string
}) {
  const uid = useId()
  const inputs = [
    { label: config.workflowInputs?.[0] ?? 'Input', icon: 'file' },
    { label: config.workflowInputs?.[1] ?? 'Input', icon: 'terminal' },
    { label: config.workflowInputs?.[2] ?? 'Input', icon: 'chip' },
  ] as const
  const outputs = [
    { label: config.workflowOutputs?.[0] ?? 'Output', icon: 'layers' },
    { label: config.workflowOutputs?.[1] ?? 'Output', icon: 'check' },
    { label: config.workflowOutputs?.[2] ?? 'Output', icon: 'arrowUpRight' },
  ] as const
  return (
    <svg
      className="workflow-svg workflow-svg-mobile"
      viewBox="0 0 360 352"
      role="img"
      aria-label="Inputs and outputs of a local AI workflow"
    >
      <defs>
        <pattern id={uid} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="1" height="1" fill="currentColor" opacity=".28" />
        </pattern>
      </defs>
      <WorkflowWires wires={mobileWires} />
      {inputs.map((node, i) => (
        <WorkflowChip
          key={node.label}
          x={60 + i * 120}
          y={44}
          w={36}
          label={node.label}
          icon={node.icon}
          color="#d16e42"
          flow="input"
          index={i}
        />
      ))}
      <g transform="translate(180 158) scale(.43) translate(-530 -215)">
        <WorkflowCore
          modules={modules}
          patternId={uid}
          companyName={companyName}
        />
      </g>
      {outputs.map((node, i) => (
        <WorkflowChip
          key={node.label}
          x={60 + i * 120}
          y={282}
          w={36}
          label={node.label}
          icon={node.icon}
          color="#6caa91"
          flow="output"
          index={i}
        />
      ))}
    </svg>
  )
}

function WorkflowDiagram({
  modules,
  config,
  companyName,
}: {
  modules: HomeModule[]
  config: HomeShowcaseData
  companyName: string
}) {
  const uid = useId()
  return (
    <svg
      className="workflow-svg workflow-svg-desktop"
      viewBox="0 0 1060 500"
      role="img"
      aria-label="Conceptual flow from training examples, configuration and model to adapter, evaluation and export"
    >
      <defs>
        <pattern id={uid} width="12" height="12" patternUnits="userSpaceOnUse">
          <rect width="1" height="1" fill="currentColor" opacity=".28" />
        </pattern>
      </defs>
      <WorkflowWires wires={desktopWires} />
      <WorkflowChip
        x={117}
        y={142}
        label={config.workflowInputs?.[0] ?? 'Input'}
        icon="file"
        color="#d16e42"
        flow="input"
        index={0}
      />
      <WorkflowChip
        x={192}
        y={258}
        label={config.workflowInputs?.[1] ?? 'Input'}
        icon="terminal"
        color="#d16e42"
        flow="input"
        index={1}
      />
      <WorkflowChip
        x={109}
        y={363}
        label={config.workflowInputs?.[2] ?? 'Input'}
        icon="chip"
        color="#d16e42"
        flow="input"
        index={2}
      />
      <WorkflowChip
        x={891}
        y={144}
        label={config.workflowOutputs?.[0] ?? 'Output'}
        icon="layers"
        color="#6caa91"
        flow="output"
        index={0}
      />
      <WorkflowChip
        x={953}
        y={243}
        label={config.workflowOutputs?.[1] ?? 'Output'}
        icon="check"
        color="#6caa91"
        flow="output"
        index={1}
      />
      <WorkflowChip
        x={967}
        y={340}
        label={config.workflowOutputs?.[2] ?? 'Output'}
        icon="arrowUpRight"
        color="#6caa91"
        flow="output"
        index={2}
      />
      <WorkflowCore
        modules={modules}
        patternId={uid}
        companyName={companyName}
      />
      <g className="workflow-caption">
        <text x="530" y="454" textAnchor="middle">
          {config.workflowCaption ?? 'Illustration'}
        </text>
      </g>
    </svg>
  )
}

export function HomeWorkflow({ site }: { site: Site }) {
  const config = site.showcase?.home
  const modules = homeModules(site.projects, config)
  const stage = useInViewMotion()
  const [paused, setPaused] = useState(false)
  if (!config || !modules.length) return null
  return (
    <section
      className="home-story-frame wrap workflow-section"
      lang="en"
      aria-labelledby="home-workflow-title"
    >
      <header className="story-heading">
        <div>
          <p className="eyebrow">Ecosystem</p>
          <h2 id="home-workflow-title">
            {config.workflowTitle ?? 'Project relationships'}
            <span className="heading-dot">.</span>
          </h2>
        </div>
        <p lang="" dir="auto">
          {site.company.tagline}
        </p>
      </header>
      <div className="workflow-stage" ref={stage} data-paused={paused}>
        <WorkflowDiagram
          modules={modules}
          config={config}
          companyName={site.company.name}
        />
        <MobileWorkflowDiagram
          modules={modules}
          config={config}
          companyName={site.company.name}
        />
        <button
          className="workflow-motion-control"
          type="button"
          aria-label={
            paused ? 'Play workflow animation' : 'Pause workflow animation'
          }
          onClick={() => setPaused((value) => !value)}
        >
          <PixelIcon name={paused ? 'play' : 'pause'} size={14} />
          {paused ? 'Play' : 'Pause'}
        </button>
      </div>
      <div className="workflow-module-links">
        {modules.map((module) => (
          <a
            key={module.kind}
            href={projectHref(module.project.id)}
            data-tone={module.kind}
          >
            <PixelIcon name={module.icon} />
            <span>
              <small>{module.action}</small>
              <strong lang="" dir="auto">
                {module.project.name}
              </strong>
            </span>
            <PixelIcon name="arrowRight" size={14} />
          </a>
        ))}
      </div>
    </section>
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
            <strong>{node.title}</strong>
          </div>
          <PlatformNodeArt node={node} />
          <span className="platform-node-file">{node.file}</span>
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
  const { copy } = useLocale()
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
          <h3>{config.platformTerminalTitle ?? 'Example workflow'}</h3>
          {config.platformTerminalDescription && (
            <p>{config.platformTerminalDescription}</p>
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
              {example.label}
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
        {guide.startsWith('#/docs/') ? 'Read archived guide' : 'Read the guide'}{' '}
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
      lang="en"
      aria-labelledby="home-platform-title"
    >
      <header className="story-heading">
        <div>
          <p className="eyebrow">Local training</p>
          <h2 id="home-platform-title">
            {config.platformTitle ?? cli.name}
            <span className="heading-dot">.</span>
          </h2>
        </div>
        <p>{config.platformDescription ?? cli.tagline ?? cli.summary}</p>
      </header>
      <div className="platform-grid">
        <article className="platform-connect">
          <div className="platform-copy">
            <h3>{config.platformConnectTitle ?? 'Workflow'}</h3>
            {config.platformConnectDescription && (
              <p>{config.platformConnectDescription}</p>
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
            <h3>{config.platformLocalTitle ?? 'Resources'}</h3>
            {config.platformLocalDescription && (
              <p>{config.platformLocalDescription}</p>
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
  const resources = homeResources(projects, scope)
  const modules = homeModules(projects, site.showcase?.home)
  const viewport = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const { copy } = useLocale()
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
  }
  return (
    <section
      className="home-story-frame wrap resources-section"
      lang="en"
      aria-labelledby="home-resource-title"
    >
      <div className="resource-sidebar">
        <div className="resource-copy">
          <p className="eyebrow">Explore</p>
          <h2 id="home-resource-title">
            Projects, guides
            <br />
            &amp; resources<span className="heading-dot">.</span>
          </h2>
          <a href="#/docs" className="button secondary">
            {copy.documentation}
            <PixelIcon name="arrowRight" />
          </a>
        </div>
        <div className="resource-index-label">
          <PixelIcon name="file" size={18} />
          <span>{String(resources.length).padStart(2, '0')} / Resources</span>
        </div>
      </div>
      <div
        className="resource-carousel"
        aria-label="Projects and documentation"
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
            const module = modules.find(
              (m) => m.project.id === resource.project.id,
            )
            const color = module?.color ?? '#d16e42'
            const external = !resource.href.startsWith('#')
            return (
              <a
                key={resource.href}
                className="resource-card"
                href={resource.href}
                target={external ? '_blank' : undefined}
                rel={external ? 'noopener noreferrer' : undefined}
              >
                <div
                  className="resource-art"
                  style={{ '--resource-color': color } as CSSProperties}
                  aria-hidden="true"
                >
                  <span className="resource-art-index">
                    {site.company.name.toUpperCase()} /{' '}
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <svg viewBox="0 0 260 148">
                    <Plate
                      x={130}
                      y={98}
                      w={79}
                      h={39}
                      depth={10}
                      color={color}
                      outline
                    />
                    <Plate
                      x={130}
                      y={76}
                      w={79}
                      h={39}
                      depth={10}
                      color={color}
                      outline
                    />
                    <Plate
                      x={130}
                      y={50}
                      w={70}
                      h={35}
                      depth={12}
                      color={color}
                    >
                      <IsoIcon
                        x={130}
                        y={50}
                        name={module?.icon ?? 'file'}
                        size={34}
                      />
                    </Plate>
                  </svg>
                </div>
                <div className="resource-card-copy">
                  <div className="meta-label">
                    {resource.category}
                    {resource.updated ? ' / ' + resource.updated : ''}
                  </div>
                  <h3 dir="auto">{resource.title}</h3>
                  <p dir="auto">
                    {resource.href.startsWith('#/projects/')
                      ? resource.project.tagline
                      : resource.project.name}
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
        <div className="resource-controls">
          <div className="resource-dots" aria-label="Select slide">
            {resources.map((resource, i) => (
              <button
                key={resource.href}
                type="button"
                aria-label={`Show ${resource.title}`}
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
              aria-label="Previous resource"
              onClick={() => select(active - 1)}
            >
              <span className="resource-prev">
                <PixelIcon name="arrowRight" size={18} />
              </span>
            </button>
            <button
              type="button"
              disabled={active >= resources.length - 1}
              aria-label="Next resource"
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
