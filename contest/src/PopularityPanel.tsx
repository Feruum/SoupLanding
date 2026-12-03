import { CommunityIcon } from './CommunityIcon'
import { useLocale } from './locale'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { initChartReveal } from './chart-reveal'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { ecosystemMetrics } from './model'
import type { Project } from './model'
import {
  cataloguePopularity,
  downloadSeries,
  projectPopularity,
} from './popularity'
import type {
  DownloadMetric,
  DownloadMode,
  PopularitySnapshot,
} from './popularity'
import './PopularityChrome.css'
const number = (value: number) => new Intl.NumberFormat('en-US').format(value)
const dateText = (value: string | number, language = 'en') =>
  new Intl.DateTimeFormat(language, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(typeof value === 'number' ? value : new Date(value))

/** A one-time entrance count, not a synthetic metric. The accessible value is always exact. */
function AnimatedNumber({ value, metric }: { value: number; metric?: string }) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(() =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? value : 0,
  )
  useEffect(() => {
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const element = ref.current
    if (
      !element ||
      media.matches ||
      typeof IntersectionObserver === 'undefined'
    ) {
      setShown(value)
      return
    }
    let frame = 0,
      started = false
    const finish = () => {
      cancelAnimationFrame(frame)
      setShown(value)
      observer.disconnect()
    }
    const tick = (time: number, start: number) => {
      const progress = Math.min(1, (time - start) / 800)
      setShown(Math.round(value * (1 - Math.pow(1 - progress, 3))))
      if (progress < 1) frame = requestAnimationFrame((now) => tick(now, start))
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting && !started) {
          started = true
          const start = performance.now()
          frame = requestAnimationFrame((time) => tick(time, start))
          observer.disconnect()
        }
      },
      { threshold: 0.15 },
    )
    const preference = () => {
      if (media.matches) finish()
    }
    const visibility = () => {
      if (document.hidden && started) finish()
    }
    observer.observe(element)
    media.addEventListener('change', preference)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
      media.removeEventListener('change', preference)
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [value])
  return (
    <strong ref={ref} data-metric={metric} data-value={value}>
      <span aria-hidden="true">{number(shown)}</span>
      <span className="sr-only">{number(value)}</span>
    </strong>
  )
}

function DownloadChart({
  metric,
  mode,
}: {
  metric: DownloadMetric
  mode: DownloadMode
}) {
  const { tr, language } = useLocale()
  const series = downloadSeries(metric.points, mode)
  const [selected, setSelected] = useState<number>()
  const [announceSelection, setAnnounceSelection] = useState(false)
  const plot = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (plot.current) return initChartReveal(plot.current)
  }, [metric.url, mode])
  const first = series[0],
    last = series[series.length - 1]
  const span = Math.max(86400000, last.time - first.time)
  const maximum = Math.max(1, ...series.map((p) => p.value))
  const points = series.map((p) => ({
    ...p,
    x: series.length === 1 ? 298 : ((p.time - first.time) / span) * 596,
    y: 232 - (p.value / maximum) * 212,
  }))
  const line = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(2)} ${p.y.toFixed(2)}`)
    .join(' ')
  const area = series.length > 1 ? `${line} L 596 232 L 0 232 Z` : ''
  const active = selected === undefined ? undefined : points[selected]
  return (
    <figure
      className="update-chart popularity-chart"
      data-records={series.length}
      data-mode={mode}
    >
      <div className="timeline-reading">
        {active ? (
          <>
            <time dateTime={active.date}>
              {dateText(active.time, language)}
            </time>
            <strong>
              {number(active.value)}{' '}
              {tr(mode === 'cumulative' ? 'cumulative' : 'daily')} ·{' '}
              {tr('{count} that day').replace('{count}', number(active.daily))}
            </strong>
          </>
        ) : (
          <>
            <span>
              {mode === 'cumulative'
                ? tr('Cumulative downloads')
                : tr('Downloads per day')}
            </span>
            <strong>
              {number(mode === 'cumulative' ? last.value : maximum)}{' '}
              {mode === 'daily' ? tr('peak') : ''}
            </strong>
          </>
        )}
      </div>
      <span
        className="sr-only"
        role="status"
        aria-atomic="true"
        lang={language}
      >
        {announceSelection && active
          ? tr(
              mode === 'cumulative'
                ? '{date}: {count} cumulative downloads, {daily} on that day.'
                : '{date}: {count} downloads, {daily} on that day.',
            )
              .replace('{date}', dateText(active.time, language))
              .replace('{count}', number(active.value))
              .replace('{daily}', number(active.daily))
          : ''}
      </span>
      <div
        ref={plot}
        className="timeline-plot"
        tabIndex={0}
        role="group"
        aria-label={tr(
          'Explore downloads by date with the left and right arrow keys',
        )}
        onKeyDown={(event) => {
          if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
            event.preventDefault()
            setAnnounceSelection(true)
            setSelected((index) =>
              event.key === 'Home'
                ? 0
                : event.key === 'End'
                  ? points.length - 1
                  : Math.max(
                      0,
                      Math.min(
                        points.length - 1,
                        (index ??
                          (event.key === 'ArrowRight' ? -1 : points.length)) +
                          (event.key === 'ArrowRight' ? 1 : -1),
                      ),
                    ),
            )
          } else if (event.key === 'Escape') {
            setAnnounceSelection(false)
            setSelected(undefined)
          }
        }}
        onBlur={() => {
          setAnnounceSelection(false)
          setSelected(undefined)
        }}
        onPointerMove={(event) => {
          setAnnounceSelection(false)
          const r = event.currentTarget.getBoundingClientRect()
          const x = Math.min(
            596,
            Math.max(0, ((event.clientX - r.left) / r.width) * 600),
          )
          let i = 0
          for (let k = 1; k < points.length; k++)
            if (Math.abs(points[k].x - x) < Math.abs(points[i].x - x)) i = k
          setSelected(i)
        }}
        onPointerLeave={() => {
          if (!announceSelection) setSelected(undefined)
        }}
      >
        <svg
          viewBox="0 0 600 240"
          preserveAspectRatio="none"
          role="img"
          aria-label={tr(
            mode === 'cumulative'
              ? 'Cumulative PyPI downloads, {start} to {end}. Recorded observations: {days}. Total: {count}.'
              : 'Daily PyPI downloads, {start} to {end}. Recorded observations: {days}. Peak day: {count}.',
          )
            .replace('{start}', first.date)
            .replace('{end}', last.date)
            .replace('{days}', String(series.length))
            .replace(
              '{count}',
              String(mode === 'cumulative' ? last.value : maximum),
            )}
        >
          <defs>
            <linearGradient
              id="popularity-area-ink"
              x1="0"
              y1="0"
              x2="0"
              y2="1"
            >
              <stop offset="0" stopColor="currentColor" stopOpacity=".2" />
              <stop offset="1" stopColor="currentColor" stopOpacity=".045" />
            </linearGradient>
          </defs>
          <path
            className="timeline-grid"
            d="M0 20H600M0 126H600M0 232H600"
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
          <g className="timeline-series">
            {area && (
              <path
                className="timeline-area"
                d={area}
                fill="url(#popularity-area-ink)"
              />
            )}
            <path
              className="timeline-line"
              d={line}
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
            {series.length === 1 && (
              <circle
                cx={points[0].x}
                cy={points[0].y}
                r="4"
                fill="currentColor"
              />
            )}
          </g>
          {active && (
            <>
              <path
                className="timeline-crosshair"
                d={`M${active.x} 15V232`}
                fill="none"
                stroke="currentColor"
                strokeDasharray="3 5"
                vectorEffect="non-scaling-stroke"
              />
              <circle cx={active.x} cy={active.y} r="3.5" fill="currentColor" />
            </>
          )}
        </svg>
      </div>
      <div className="timeline-dates">
        <time dateTime={first.date}>{dateText(first.time, language)}</time>
        <time dateTime={last.date}>{dateText(last.time, language)}</time>
      </div>
      <figcaption className="metrics-caption">
        <a href={metric.source} target="_blank" rel="noopener noreferrer">
          {tr('Source: PyPI Stats')} <PixelIcon name="arrowUpRight" size={12} />
        </a>{' '}
        · {tr('excludes known mirrors')}{' '}
        <span>
          ·{' '}
          {tr('{days} recorded days').replace('{days}', String(series.length))}
        </span>
      </figcaption>
    </figure>
  )
}

function AvailabilityRows({ projects }: { projects: Project[] }) {
  const { tr, statusText } = useLocale()
  const stats = ecosystemMetrics(projects)
  return (
    <>
      <div className="metric-rows">
        {stats.statuses.map(({ status, count }) => (
          <div className="metric-row" key={status}>
            <div>
              <span dir="auto">{statusText(status)}</span>
              <strong>{count}</strong>
            </div>
            <div className="metric-track">
              <i
                data-status={
                  ['released', 'beta', 'in_development', 'archived'].includes(
                    status,
                  )
                    ? status
                    : 'other'
                }
                style={
                  {
                    '--bar-width': `${stats.total ? (count / stats.total) * 100 : 0}%`,
                  } as CSSProperties
                }
              />
            </div>
          </div>
        ))}
      </div>
      <p className="metrics-caption">
        {tr(
          stats.total === 1
            ? 'Status breakdown · {count} project'
            : 'Status breakdown · {count} projects',
        ).replace('{count}', String(stats.total))}
      </p>
    </>
  )
}

function CatalogueDashboard({ projects }: { projects: Project[] }) {
  const { tr } = useLocale()
  const stats = ecosystemMetrics(projects)
  return (
    <>
      <div className="metrics-main">
        <div className="metrics-total">
          <span>{tr('Total projects')}</span>
          <strong data-metric="total">{stats.total}</strong>
          <p>{tr('In the current project catalogue')}</p>
        </div>
        <div className="metrics-chart">
          <div className="metrics-chart-head">
            <span>{tr('Project availability')}</span>
          </div>
          <AvailabilityRows projects={projects} />
        </div>
      </div>
      <div className="metrics-bottom">
        <div>
          <strong data-metric="released">{stats.released}</strong>
          <span>{tr('Available now')}</span>
        </div>
        <div>
          <strong data-metric="github">{stats.githubLinks}</strong>
          <span>{tr('GitHub project links')}</span>
        </div>
        <div>
          <strong data-metric="features">{stats.features}</strong>
          <span>{tr('Documented features')}</span>
        </div>
      </div>
    </>
  )
}

function PopularityDashboard({
  data,
  snapshot,
}: {
  data: ReturnType<typeof cataloguePopularity>
  snapshot: PopularitySnapshot
}) {
  const { tr, language } = useLocale()
  const selected = data.downloads[0]
  const repo = selected
    ? data.repositories.find((r) => r.project.id === selected.project.id)
    : data.repositories[0]
  const total =
    selected?.points.reduce((sum, p) => sum + p.downloads, 0) ??
    data.repositories.reduce((sum, r) => sum + r.stars, 0)
  const sourceDate = dateText(snapshot.retrievedAt, language)
  if (!selected)
    return (
      <>
        <div className="metrics-main">
          <div className="metrics-total">
            <span>{tr('GitHub stars across listed repositories')}</span>
            <AnimatedNumber value={total} metric="github-stars-total" />
            <p>
              {tr('Snapshot')} · {sourceDate}
            </p>
          </div>
          <div className="metrics-chart">
            <div className="metrics-chart-head">
              <span>{tr('GitHub repository stars')}</span>
            </div>
            <div className="metric-rows">
              {data.repositories.map((r) => (
                <div className="metric-row" key={r.url}>
                  <div>
                    <span dir="auto">{r.project.name}</span>
                    <strong>{number(r.stars)}</strong>
                  </div>
                  <div className="metric-track">
                    <i
                      style={
                        {
                          '--bar-width': `${total ? (r.stars / total) * 100 : 0}%`,
                        } as CSSProperties
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="metrics-caption">{tr('GitHub stars')}</p>
          </div>
        </div>
      </>
    )
  return (
    <>
      <div className="metrics-main popularity-main">
        <div className="metrics-total">
          <span>
            <span lang="" dir="auto">
              {selected.project.name}
            </span>{' '}
            {tr('downloads in the recorded period')}
          </span>
          <AnimatedNumber
            key={selected.url}
            value={total}
            metric="download-total"
          />
          <p>
            {dateText(selected.points[0].date, language)} —{' '}
            {dateText(
              selected.points[selected.points.length - 1].date,
              language,
            )}
          </p>
        </div>
        <div className="metrics-chart timeline-panel">
          <div className="metrics-chart-head">
            <div className="popularity-chart-title">
              <PixelIcon name="arrowDown" size={16} />
              <span dir="auto">
                {selected.project.name} {tr('downloads')}
              </span>
            </div>
          </div>
          <DownloadChart
            key={selected.url}
            metric={selected}
            mode="cumulative"
          />
        </div>
      </div>
      <div className="metrics-bottom popularity-bottom">
        <div>
          <AnimatedNumber
            key={`${selected.url}:week`}
            value={selected.weekly}
            metric="weekly-downloads"
          />
          <span>{tr('Weekly PyPI downloads')}</span>
          <a
            className="metrics-source"
            href={selected.source}
            target="_blank"
            rel="noopener noreferrer"
          >
            PyPI Stats <PixelIcon name="arrowUpRight" size={12} />
          </a>
        </div>
        <div>
          {repo ? (
            <>
              <AnimatedNumber
                key={repo.url}
                value={repo.stars}
                metric="github-stars"
              />
              <span>{tr('GitHub stars')}</span>
              <a
                className="metrics-source"
                href={repo.url}
                target="_blank"
                rel="noopener noreferrer"
                dir="auto"
              >
                {repo.project.name} · {sourceDate}{' '}
                <PixelIcon name="arrowUpRight" size={12} />
              </a>
            </>
          ) : (
            <>
              <AnimatedNumber value={selected.monthly} />
              <span>{tr('Monthly PyPI downloads')}</span>
            </>
          )}
        </div>
        <div>
          {repo ? (
            <>
              <AnimatedNumber
                key={`${repo.url}:contributors`}
                value={repo.contributors ?? repo.forks}
                metric="github-contributors"
              />
              <span>
                {tr(
                  repo.contributors === undefined
                    ? 'GitHub forks'
                    : 'Contributors',
                )}
              </span>
              <a
                className="metrics-source"
                href={repo.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub · {sourceDate}{' '}
                <PixelIcon name="arrowUpRight" size={12} />
              </a>
            </>
          ) : (
            <>
              <AnimatedNumber value={selected.points.length} />
              <span>{tr('Recorded days')}</span>
            </>
          )}
        </div>
      </div>
    </>
  )
}

export function EcosystemDashboard({
  projects,
  snapshot,
}: {
  projects: Project[]
  snapshot?: PopularitySnapshot
}) {
  const { tr, language } = useLocale()
  const data = snapshot ? cataloguePopularity(projects, snapshot) : null
  const available =
    data && (data.downloads.length > 0 || data.repositories.length > 0)
  return (
    <section
      id="ecosystem"
      className="ecosystem-dashboard"
      lang={language}
      aria-labelledby="ecosystem-title"
    >
      <div className="panel-heading">
        <p className="eyebrow">{tr('Ecosystem')}</p>
        <h2 id="ecosystem-title">
          {available && data?.downloads[0]
            ? tr(`${data.downloads[0].project.name} in numbers`)
            : available
              ? tr('Public repository activity')
              : tr('Catalogue overview')}
          <span className="heading-dot">.</span>
        </h2>
      </div>
      {available && snapshot && data ? (
        <PopularityDashboard data={data} snapshot={snapshot} />
      ) : (
        <CatalogueDashboard projects={projects} />
      )}
    </section>
  )
}

/** Show only measurements that can be traced to this project's own source link. */
export function ProjectPopularity({
  project,
  detail = false,
  snapshot,
}: {
  project: Project
  detail?: boolean
  snapshot?: PopularitySnapshot
}) {
  const { tr, language } = useLocale()
  if (!snapshot) return null
  const { downloads, repositories } = projectPopularity(project, snapshot)
  if (!downloads.length && !repositories.length) return null
  const items = [
    ...repositories.flatMap((r) => [
      {
        label: 'Stars',
        value: r.stars,
        url: r.url,
        icon: 'github' as const,
        source: 'GitHub',
      },
      {
        label: r.contributors === undefined ? 'Forks' : 'Contributors',
        value: r.contributors ?? r.forks,
        url: r.url,
        icon: 'users' as const,
        source: 'GitHub',
      },
    ]),
    ...downloads.map((d) => ({
      label: 'Weekly downloads',
      value: d.weekly,
      url: d.source,
      icon: 'arrowDown' as const,
      source: 'PyPI Stats',
    })),
  ]
  return (
    <div
      className={
        detail
          ? 'project-popularity project-popularity-detail'
          : 'project-popularity'
      }
    >
      {items.map((item, i) => (
        <a key={i} href={item.url} target="_blank" rel="noopener noreferrer">
          {item.icon === 'github' ? (
            <CommunityIcon name="github" size={16} />
          ) : (
            <PixelIcon name={item.icon} size={16} />
          )}
          <strong>{number(item.value)}</strong>
          <span className="metric-link-label">
            {tr(item.label)} · {item.source}
          </span>
          <small className="metric-snapshot-date">
            {dateText(snapshot.retrievedAt, language)}
          </small>
          <PixelIcon name="arrowUpRight" size={12} />
        </a>
      ))}
    </div>
  )
}

/** The main chart already reports its primary project. Preserve secondary
 * sources as compact labelled links instead of repeating the main figures. */
export function ProjectMetricRows({
  projects,
  snapshot,
}: {
  projects: Project[]
  snapshot?: PopularitySnapshot
}) {
  const { language } = useLocale()
  if (!snapshot) return null
  const main = cataloguePopularity(projects, snapshot).downloads[0]?.project.id
  const records = projects.filter((project) => {
    const { downloads, repositories } = projectPopularity(project, snapshot)
    return (
      downloads.length + repositories.length > 0 &&
      (project.id !== main || downloads.length > 1 || repositories.length > 1)
    )
  })
  if (!records.length) return null
  return (
    <div className="home-project-metrics wrap" lang={language}>
      {records.map((project) => (
        <div key={project.id}>
          <strong lang="" dir="auto">
            {project.name}
          </strong>
          <ProjectPopularity project={project} snapshot={snapshot} />
        </div>
      ))}
    </div>
  )
}
