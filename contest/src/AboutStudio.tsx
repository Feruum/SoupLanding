import { useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { PixelIcon } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import { projectHref } from './model'
import type { Project } from './model'
import { toggleExpanded } from './about-studio'

const ease = [0.23, 1, 0.32, 1] as const
export { default as AboutBrandStage } from './AboutEcosystem'

/**
 * Adapted from the free Skiper UI HoverExpand_001 (Skiper52),
 * https://skiper-ui.com/registry/skiper52.json, @gurvinder-singh02.
 * Licensed for modification with attribution. The active-image state and
 * AnimatePresence content transition are reused with a responsive layout grid,
 * explicit accessible card controls, and original Soup product information.
 */
export function CompanyWorkflow({
  cli,
  wall,
}: {
  cli: Project
  wall: Project
}) {
  const stages: {
    title: string
    icon: PixelIconName
    tone: string
    input: string
    output: string
    description: string
    project: Project
  }[] = [
    {
      title: 'Teach',
      icon: 'data',
      tone: 'terminal',
      input: 'Your examples',
      output: 'Model adapter',
      description:
        'Teach an open model a specific task using your examples and a training configuration.',
      project: cli,
    },
    {
      title: 'Check',
      icon: 'check',
      tone: 'layers',
      input: 'Test examples',
      output: 'Evaluation',
      description:
        'Compare the model’s answers with the behaviour you expect before deciding to ship.',
      project: cli,
    },
    {
      title: 'Run',
      icon: 'chip',
      tone: 'workspace',
      input: 'Your model',
      output: 'Local inference',
      description: 'Use or export the model you trained on your own hardware.',
      project: cli,
    },
    {
      title: 'Protect',
      icon: 'shield',
      tone: 'shield',
      input: 'AI application',
      output: 'Policy decision',
      description:
        wall.summary ||
        wall.tagline ||
        'Keep application and agent actions under your control.',
      project: wall,
    },
  ]
  const [activeImage, setActiveImage] = useState<number | null>(null)
  const reduced = !!useReducedMotion()
  const layoutTransition = reduced
    ? { duration: 0 }
    : { type: 'spring' as const, duration: 0.55, bounce: 0.1 }
  return (
    <section
      className="company-workflow"
      aria-labelledby="company-workflow-title"
    >
      <div className="workflow-section-heading">
        <div>
          <p className="eyebrow">Local AI workflow</p>
          <h2 id="company-workflow-title">
            One ecosystem.
            <br />
            Four things you can do<span className="heading-dot">.</span>
          </h2>
        </div>
        <div>
          <p>
            Explore the stages. Select any card to unfold the workflow and its
            project.
          </p>
          <span className="meta-label">
            SELECT A CARD <PixelIcon name="arrowDown" size={13} />
          </span>
        </div>
      </div>
      <motion.div
        className="workflow-gallery"
        data-expanded={activeImage !== null}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && activeImage !== null) {
            event.currentTarget
              .querySelectorAll<HTMLButtonElement>('.workflow-tile')
              [activeImage]?.focus({ preventScroll: true })
            setActiveImage(null)
          }
        }}
        initial={reduced ? false : { opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.1 }}
        transition={{ duration: reduced ? 0 : 0.6, ease }}
      >
        {stages.map((stage, index) => {
          const active = activeImage === index
          return (
            <motion.article
              key={stage.title}
              layout={!reduced}
              className="workflow-card"
              data-tone={stage.tone}
              data-active={active}
              transition={layoutTransition}
            >
              <motion.button
                layout={reduced ? false : 'position'}
                className="workflow-tile"
                type="button"
                aria-expanded={active}
                aria-pressed={active}
                aria-controls={active ? 'workflow-content-' + index : undefined}
                onClick={() =>
                  setActiveImage((previous) => toggleExpanded(previous, index))
                }
              >
                <span className="workflow-card-icon">
                  <PixelIcon name={stage.icon} size={52} />
                </span>
                <span className="workflow-card-title">
                  {stage.title}
                  <i>.</i>
                </span>
                <span className="workflow-card-expand" aria-hidden="true">
                  {active ? '−' : '+'}
                </span>
                {!active && (
                  <span className="workflow-card-summary">
                    {stage.input} <PixelIcon name="arrowRight" size={13} />{' '}
                    {stage.output}
                  </span>
                )}
              </motion.button>
              <AnimatePresence initial={false}>
                {active && (
                  <motion.div
                    id={'workflow-content-' + index}
                    className="workflow-expanded-content"
                    initial={reduced ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: reduced ? 0 : -5 }}
                    transition={{ duration: reduced ? 0 : 0.28, ease }}
                  >
                    <div
                      className="workflow-stage-copy"
                      data-stage={stage.title}
                    >
                      <p>{stage.description}</p>
                      <a
                        className="workflow-project-link"
                        href={projectHref(stage.project.id)}
                      >
                        {stage.project.name} <PixelIcon name="arrowRight" />
                      </a>
                    </div>
                    <div className="workflow-route" aria-hidden="true">
                      <div className="workflow-route-node">
                        <PixelIcon name="file" size={26} />
                        <span>{stage.input}</span>
                      </div>
                      <i />
                      <div className="workflow-route-mark">
                        <PixelIcon name={stage.icon} size={40} />
                      </div>
                      <i />
                      <div className="workflow-route-node">
                        <PixelIcon name="check" size={26} />
                        <span>{stage.output}</span>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.article>
          )
        })}
      </motion.div>
      <p className="studio-credit">
        Motion:{' '}
        <a
          href="https://skiper-ui.com/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Skiper UI
        </a>{' '}
        · Original Soup artwork
      </p>
    </section>
  )
}
