import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import { safeHref } from './model'
import type { Project } from './model'
import type { QuickstartIntroData } from './showcase-data'
import { useLocalDocHref } from './docs-context'
import { cliGuide, activeJourneyStep } from './cli-journey'
import type { GuideStep } from './cli-journey'
import { CliJourneyScene } from './CliJourneyScene'
import { useLocale } from './locale'
import { CliCodeBlock } from './CliTerminal'
import './CliJourney.css'

function Guide({
  steps,
  intro,
}: {
  steps: readonly GuideStep[]
  intro?: QuickstartIntroData
}) {
  const currentGuide = intro ? safeHref(intro.source) : undefined
  const archiveGuide = useLocalDocHref(currentGuide ?? '')
  const root = useRef<HTMLDivElement>(null)
  const visual = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState(0)
  const { tr } = useLocale()
  useEffect(() => {
    const element = root.current
    const visualPanel = visual.current
    if (!element || !visualPanel) return
    const sections = [
      ...element.querySelectorAll<HTMLElement>('.cli-guide-step'),
    ]
    const mobilePinned = matchMedia(
      '(max-width: 820px) and (min-height: 581px)',
    )
    const desktopPinned = matchMedia(
      '(min-width: 821px) and (min-height: 561px)',
    )
    let pinnedHeight = 0
    let frame = 0
    const update = () => {
      frame = 0
      const header =
        document.querySelector('.site-header')?.getBoundingClientRect()
          .bottom ?? 76
      const height = mobilePinned.matches ? visualPanel.offsetHeight : 0
      if (height !== pinnedHeight) {
        pinnedHeight = height
        element.style.setProperty('--cli-pinned-height', `${height}px`)
      }
      const anchor = desktopPinned.matches
        ? Math.max(header + 30, innerHeight * 0.33)
        : header + pinnedHeight + 30
      setActive(
        activeJourneyStep(
          sections.map((section) => section.getBoundingClientRect().top),
          anchor,
        ),
      )
    }
    const queue = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    window.addEventListener('scroll', queue, { passive: true })
    window.addEventListener('resize', queue)
    const resize =
      typeof ResizeObserver === 'function'
        ? new ResizeObserver(queue)
        : undefined
    resize?.observe(element)
    resize?.observe(visualPanel)
    update()
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', queue)
      window.removeEventListener('resize', queue)
      resize?.disconnect()
    }
  }, [steps.length])
  function goTo(index: number, pointer: boolean) {
    const target = document.getElementById(`cli-step-${steps[index].id}`)
    target?.scrollIntoView({
      block: 'start',
      behavior:
        pointer && !matchMedia('(prefers-reduced-motion: reduce)').matches
          ? 'smooth'
          : 'instant',
    })
    target?.querySelector('h3')?.focus({ preventScroll: true })
  }
  return (
    <section
      className="cli-guide"
      aria-labelledby="cli-guide-heading"
      id="cli-guide"
    >
      <div className="cli-guide-grid" ref={root}>
        <aside className="cli-guide-sidebar">
          <div className="cli-guide-intro">
            <p className="eyebrow">{tr('Quickstart')}</p>
            <h2 id="cli-guide-heading" tabIndex={-1}>
              {tr(intro?.title ?? 'Step-by-step guide')}
              <span className="heading-dot">.</span>
            </h2>
            {intro?.description && <p>{tr(intro.description)}</p>}
            {intro?.archiveLabel && !archiveGuide && (
              <p className="cli-guide-archive">{intro.archiveLabel}</p>
            )}
          </div>
          <div className="cli-guide-visual" ref={visual}>
            <CliJourneyScene
              active={Math.min(active, steps.length - 1)}
              steps={steps}
            />
            <nav
              className="cli-step-nav"
              aria-label={tr('Quickstart chapters')}
              style={{ '--chapters': steps.length } as CSSProperties}
            >
              {steps.map((step, index) => (
                <button
                  type="button"
                  key={step.id}
                  aria-current={active === index ? 'step' : undefined}
                  aria-controls={`cli-step-${step.id}`}
                  onClick={(event) => goTo(index, event.detail > 0)}
                >
                  <span>0{index + 1}</span>
                  {tr(step.navLabel ?? step.title)}
                </button>
              ))}
            </nav>
          </div>
          {archiveGuide && (
            <a className="text-link cli-guide-link" href={archiveGuide}>
              {tr(intro?.archiveLabel ?? 'Archived guide')}{' '}
              <PixelIcon name="arrowRight" size={14} />
            </a>
          )}
          {currentGuide && !archiveGuide && (
            <a
              className="text-link cli-guide-link"
              href={currentGuide}
              target="_blank"
              rel="noopener noreferrer"
            >
              Current guide <PixelIcon name="arrowUpRight" size={14} />
            </a>
          )}
        </aside>
        <div className="cli-guide-steps">
          {intro?.prerequisites?.length ? (
            <section
              className="cli-guide-prerequisites"
              aria-label={tr('Before you install')}
            >
              <h3>{tr('Before you install')}</h3>
              <ul>
                {intro.prerequisites.map((item, index) => (
                  <li key={index}>{tr(item)}</li>
                ))}
              </ul>
            </section>
          ) : null}
          {steps.map((step, index) => (
            <article
              key={step.id}
              className="cli-guide-step"
              id={`cli-step-${step.id}`}
              data-active={active === index}
            >
              <div className="cli-step-heading">
                <span className="cli-step-number">0{index + 1}</span>
                <div>
                  <h3 tabIndex={-1}>{tr(step.title)}</h3>
                  <p>{tr(step.description)}</p>
                </div>
              </div>
              {step.file && step.code && (
                <CliCodeBlock file={step.file} code={step.code} />
              )}
              {step.extra && (
                <CliCodeBlock file={step.extra.file} code={step.extra.code} />
              )}
              {step.note && <p className="cli-step-note">{step.note}</p>}
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

export default function CliJourney({ project }: { project: Project }) {
  const { language } = useLocale()
  const steps = cliGuide(project)
  if (!steps.length) return null
  return (
    <div className="cli-journey wrap" lang={language}>
      <Guide steps={steps} intro={project.showcase?.quickstartIntro} />
    </div>
  )
}
