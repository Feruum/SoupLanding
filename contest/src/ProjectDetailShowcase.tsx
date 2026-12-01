import { useEffect } from 'react'
import type { RefObject } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import type { Project } from './model'
import { heroScene } from './product-hero'
import {
  layerMemoryMeasurement,
  projectContentCells,
  projectDetailStory,
  projectFeatureTarget,
} from './project-detail-story'
import './ProjectDetailShowcase.css'

const featureIcons: Record<string, PixelIconName> = {
  Agent: 'shield',
  Gateway: 'network',
  Console: 'monitor',
  Teach: 'data',
  Check: 'check',
  Run: 'play',
}

type Explore = (id: string, animated: boolean) => void

/** Enhancement only: content is always visible, even before its one-shot animation. */
export function useProjectGridMotion(
  root: RefObject<HTMLDivElement | null>,
  projectId: string,
) {
  useEffect(() => {
    if (!root.current || typeof IntersectionObserver === 'undefined') return
    const media = matchMedia('(prefers-reduced-motion: reduce)')
    const items = [
      ...root.current.querySelectorAll<HTMLElement>('[data-grid-motion]'),
    ]
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const element = entry.target as HTMLElement
          element.dataset.gridEntered = 'true'
          observer.unobserve(element)
        }
      },
      { threshold: 0.25 },
    )
    const subscribe = () => {
      observer.disconnect()
      if (media.matches) return
      items
        .filter((item) => !item.dataset.gridEntered)
        .forEach((item) => observer.observe(item))
    }
    subscribe()
    media.addEventListener('change', subscribe)
    return () => {
      observer.disconnect()
      media.removeEventListener('change', subscribe)
    }
  }, [root, projectId])
}

function Workflow({
  project,
  onExplore,
}: {
  project: Project
  onExplore: Explore
}) {
  return (
    <div className="project-flow" data-grid-motion="flow">
      {(project.showcase?.lab?.workflow ?? []).map((item) => {
        const id = projectFeatureTarget(project, item.feature)
        const content = (
          <>
            <span className="project-flow-symbol">
              <PixelIcon name={item.icon} size={24} />
            </span>
            <span>{item.label}</span>
          </>
        )
        return (
          <div className="project-flow-step" key={item.label}>
            {id ? (
              <button
                type="button"
                className="project-flow-button"
                aria-label={`Explore ${item.label.toLowerCase()}: ${item.feature}`}
                aria-controls={id}
                onClick={(event) => onExplore(id, event.detail > 0)}
              >
                {content}
              </button>
            ) : (
              <span className="project-flow-button">{content}</span>
            )}
          </div>
        )
      })}
    </div>
  )
}

function CodeLabels({ labels }: { labels: readonly string[] }) {
  return (
    <div className="project-code-labels">
      {labels.map((label) => (
        <code key={label}>{label}</code>
      ))}
    </div>
  )
}

export function ProjectDetailShowcase({
  project,
  onExplore,
}: {
  project: Project
  onExplore: Explore
}) {
  const story = projectDetailStory(project)
  const lab = project.showcase?.lab
  const cells = projectContentCells(project)
  const measurement = layerMemoryMeasurement(project)
  const known = heroScene(project).kind !== 'generic'
  const visibleCells = known || project.highlights.length ? cells : []
  const migration = lab?.migration
  const migrationTarget = migration
    ? projectFeatureTarget(project, migration.feature)
    : undefined
  return (
    <>
      {visibleCells.length > 0 && (
        <div
          className="project-content-row project-content-capabilities"
          aria-label={
            project.highlights.length
              ? 'Project highlights'
              : 'Core capabilities'
          }
        >
          {visibleCells.map((cell, i) => (
            <article
              className="project-content-cell project-capability"
              data-grid-motion={cell.kind}
              key={i}
            >
              {cell.kind === 'measurement' ? (
                <>
                  {cell.value && (
                    <h3 className="project-measurement" lang="" dir="auto">
                      {cell.value}
                    </h3>
                  )}
                  {cell.text && (
                    <p lang="" dir="auto">
                      {cell.text}
                    </p>
                  )}
                  {story?.kind === 'terminal' &&
                  i === 0 &&
                  lab?.methodLabels?.length ? (
                    <CodeLabels labels={lab.methodLabels} />
                  ) : null}
                </>
              ) : (
                <>
                  {cell.title && (
                    <h3 lang="" dir="auto">
                      {cell.title}
                    </h3>
                  )}
                  {cell.text && (
                    <p lang="" dir="auto">
                      {cell.text}
                    </p>
                  )}
                  <div className="project-capability-bottom">
                    {cell.title && Object.hasOwn(featureIcons, cell.title) && (
                      <div
                        className="project-capability-symbol"
                        aria-hidden="true"
                      >
                        <PixelIcon name={featureIcons[cell.title]} size={32} />
                      </div>
                    )}
                    {cell.title &&
                      projectFeatureTarget(project, cell.title) && (
                        <button
                          className="project-capability-action"
                          type="button"
                          aria-label={`Explore ${cell.title}`}
                          aria-controls={projectFeatureTarget(
                            project,
                            cell.title,
                          )}
                          onClick={(event) =>
                            onExplore(
                              projectFeatureTarget(project, cell.title!)!,
                              event.detail > 0,
                            )
                          }
                        >
                          Explore <PixelIcon name="arrowRight" />
                        </button>
                      )}
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
      {measurement && (
        <aside className="project-measurement-scope" lang="en">
          <p>{measurement.scope}</p>
        </aside>
      )}
      {story?.kind === 'terminal' && (
        <div className="project-content-row project-content-pair" lang="en">
          <article className="project-content-cell project-capability">
            <h3>{story.title}</h3>
            {lab?.workflow?.length ? (
              <Workflow project={project} onExplore={onExplore} />
            ) : null}
          </article>
          <article className="project-content-cell project-capability">
            <h3>{story.secondaryTitle}</h3>
            {migration && (
              <div className="project-stack" data-grid-motion="stack">
                <CodeLabels labels={migration.inputs} />
                {migrationTarget ? (
                  <button
                    type="button"
                    className="project-stack-command"
                    aria-label="Explore configuration migration"
                    aria-controls={migrationTarget}
                    onClick={(event) =>
                      onExplore(migrationTarget, event.detail > 0)
                    }
                  >
                    <PixelIcon name="terminal" size={18} />
                    <code>{migration.command}</code>
                    <PixelIcon name="arrowRight" />
                  </button>
                ) : (
                  <div className="project-stack-command">
                    <PixelIcon name="terminal" size={18} />
                    <code>{migration.command}</code>
                  </div>
                )}
                <CodeLabels labels={migration.outputs} />
              </div>
            )}
          </article>
        </div>
      )}
    </>
  )
}
