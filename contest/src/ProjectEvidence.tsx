import { useLocale } from './locale'
import { Fragment, useState } from 'react'
import { useLocalDocHref } from './docs-context'
import { isArchiveHref } from './docs-routing'
import { PixelIcon } from '../../src/soup/PixelIcon'
import type { Project } from './model'
import {
  featureEvidence,
  hasRecordedLayerMeasurement,
  heroScene,
  projectTone,
} from './product-hero'
import './ProjectEvidenceChrome.css'

export function ProjectPreview({ project }: { project: Project }) {
  const { tr, language, dataText } = useLocale()
  const kind = heroScene(project).kind
  const preview = project.showcase?.preview
  if (
    !preview ||
    kind === 'generic' ||
    (preview.showHighlights &&
      project.showcase?.measurement &&
      !hasRecordedLayerMeasurement(project))
  ) {
    if (
      !project.highlights.length &&
      !project.features.length &&
      !project.install
    )
      return null
    return (
      <div
        className="project-preview"
        data-kind="generic"
        data-tone={projectTone(project)}
      >
        <div className="preview-window">
          <div className="preview-window-title">Project details</div>
          {project.highlights.length ? (
            <div className="preview-facts">
              {project.highlights.slice(0, 3).map((h, i) => (
                <div key={i}>
                  <strong lang="" dir="auto">
                    {h.value}
                  </strong>
                  <span lang="" dir="auto">
                    {h.label && dataText(h.label)}
                  </span>
                </div>
              ))}
            </div>
          ) : project.install ? (
            <pre>
              <code lang="">{project.install}</code>
            </pre>
          ) : (
            <ul>
              {project.features.slice(0, 3).map((feature, i) => (
                <li key={i} lang="" dir="auto">
                  {feature.title || feature.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    )
  }
  return (
    <div className="project-preview" data-kind={kind} lang={language}>
      <div className="preview-window">
        <div className="preview-window-title">
          <PixelIcon
            name={
              kind === 'terminal'
                ? 'terminal'
                : kind === 'layers'
                  ? 'layers'
                  : kind === 'shield'
                    ? 'shield'
                    : 'monitor'
            }
            size={16}
          />
          <span>{tr(preview.title)}</span>
        </div>
        {preview.code && (
          <pre className="preview-terminal" dir="ltr">
            <code>
              {preview.code.startsWith('$ ') ? (
                <>
                  <span>$ </span>
                  {preview.code.slice(2)}
                </>
              ) : (
                preview.code
              )}
            </code>
          </pre>
        )}
        {kind === 'terminal' && preview.rows?.length ? (
          <dl className="preview-file-lines">
            {preview.rows.map((row, index) => (
              <div key={index}>
                <dt>{tr(row.label)}</dt>
                <dd>{tr(row.value)}</dd>
              </div>
            ))}
          </dl>
        ) : preview.rows?.length ? (
          <div className="preview-checkpoints">
            {preview.rows.map((row, index) => (
              <div key={index}>
                <PixelIcon
                  name={kind === 'shield' ? 'shield' : 'check'}
                  size={17}
                />
                <strong>{tr(row.label)}</strong>
                <span>{tr(row.value)}</span>
              </div>
            ))}
          </div>
        ) : null}
        {preview.showHighlights && (
          <div className="preview-facts">
            {project.highlights.slice(0, 3).map((h, i) => (
              <div key={i}>
                <strong lang="" dir="auto">
                  {h.value}
                </strong>
                <span lang="" dir="auto">
                  {h.label && dataText(h.label)}
                </span>
              </div>
            ))}
          </div>
        )}
        {preview.note && <p className="preview-note">{tr(preview.note)}</p>}
        {preview.flow?.length ? (
          <div className="preview-flow">
            {preview.flow.map((label, index) => (
              <Fragment key={index}>
                {index > 0 && <PixelIcon name="arrowRight" />}
                <span>{tr(label)}</span>
              </Fragment>
            ))}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function FeatureContext({
  project,
  title,
}: {
  project: Project
  title?: string
}) {
  const proof = featureEvidence(project, title)
  const rawSource =
    proof?.source ??
    ['docs', 'github', 'site']
      .map((kind) => project.links.find((link) => link.kind === kind)?.url)
      .find(Boolean) ??
    ''
  const localDoc = useLocalDocHref(rawSource)
  const source = localDoc
  if (!proof || (!proof.detail && !proof.items.length && !source)) return null
  return (
    <div className="feature-context" lang="en">
      {proof.detail && <p>{proof.detail}</p>}
      {!!proof.items.length && (
        <ul>
          {proof.items.map((item) => (
            <li key={item}>
              <span className="feature-context-marker" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      )}
      {source && (
        <a className="feature-doc-link" href={source}>
          {isArchiveHref(localDoc)
            ? 'Read archived guide'
            : 'Read documentation'}{' '}
          <PixelIcon name="arrowRight" size={13} />
        </a>
      )}
    </div>
  )
}

export function FeatureProof({
  project,
  title,
}: {
  project: Project
  title?: string
}) {
  const proof = featureEvidence(project, title)
  const [active, setActive] = useState(0)
  if (!proof) return null
  const example = proof.examples[active] ?? proof.examples[0]
  return (
    <div
      className="feature-proof"
      lang="en"
      data-example={active}
      data-example-count={proof.examples.length}
    >
      <div className="feature-demo-window">
        <header className="feature-demo-header">
          <span className="feature-demo-dots" aria-hidden="true">
            <i />
            <i />
            <i />
          </span>
          <span>{proof.label}</span>
          <span className="feature-demo-badge">
            {project.showcase?.measurement?.featureTitle === title &&
            hasRecordedLayerMeasurement(project)
              ? 'MEASURED RUN'
              : (proof.badge ??
                (heroScene(project).kind === 'workspace'
                  ? 'CONCEPT'
                  : 'EXAMPLE'))}
          </span>
        </header>
        {proof.examples.length > 1 && (
          <div
            className="feature-demo-tabs"
            role="group"
            aria-label={
              (proof.badge === 'STATUS' ? 'Status: ' : 'Examples: ') +
              (title ?? proof.label)
            }
          >
            {proof.examples.map((item, index) => (
              <button
                key={item.name}
                type="button"
                aria-pressed={active === index}
                onClick={() => setActive(index)}
              >
                {item.name}
              </button>
            ))}
          </div>
        )}
        <div key={active} className="feature-demo-content" aria-live="polite">
          <div className="feature-demo-title">
            <PixelIcon name="terminal" size={16} />
            <span>{example.title}</span>
          </div>
          {example.code && (
            <pre dir="ltr" className="feature-demo-code">
              <code>{example.code}</code>
            </pre>
          )}
          {example.rows && (
            <dl className="feature-demo-rows">
              {example.rows.map((entry, index) => (
                <div key={index}>
                  <dt>{entry.label}</dt>
                  <dd data-tone-result={entry.tone}>{entry.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {example.note && <p className="feature-demo-note">{example.note}</p>}
        </div>
      </div>
    </div>
  )
}
