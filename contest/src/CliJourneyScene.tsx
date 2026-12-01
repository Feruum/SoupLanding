import type { ReactNode } from 'react'
import type { GuideStep } from './cli-journey'
import { journeySceneStation } from './cli-journey'
import { useLocale } from './locale'

type Phase = 'complete' | 'active' | 'pending'

function CorePart({
  chapter,
  phase,
  children,
}: {
  chapter: string
  phase: Phase
  children: ReactNode
}) {
  return (
    <g className="cli-core-part" data-chapter={chapter} data-phase={phase}>
      {children}
    </g>
  )
}

/** One cutaway model core, not a line of stations or a stack of unrelated
 * plates. Each guide chapter completes a distinct part of the same object. */
export function CliJourneyScene({
  active,
  steps,
}: {
  active: number
  steps: readonly GuideStep[]
}) {
  const { tr, language } = useLocale()
  const step = steps[active]
  function phase(chapter: string): Phase {
    const index = steps.findIndex((item) => item.id === chapter)
    return index === active
      ? 'active'
      : index >= 0 && index < active
        ? 'complete'
        : 'pending'
  }
  return (
    <figure
      className="cli-scene"
      data-scene="model-core"
      data-station={journeySceneStation(step.id)}
      data-step={active}
      data-chapter={step.id}
      lang={language}
    >
      <div className="cli-scene-head">
        <span>
          <i /> {tr('Workflow / local')}
        </span>
        <span>
          {String(active + 1).padStart(2, '0')} /{' '}
          {String(steps.length).padStart(2, '0')}
        </span>
      </div>
      <svg viewBox="0 0 600 345" className="cli-scene-svg" aria-hidden="true">
        <defs>
          <pattern
            id="cli-core-grid"
            width="27"
            height="27"
            patternUnits="userSpaceOnUse"
            patternTransform="matrix(1 .5 -1 .5 0 0)"
          >
            <path
              d="M27 0H0V27"
              fill="none"
              stroke="#8d6a55"
              strokeOpacity=".15"
            />
          </pattern>
          <radialGradient id="cli-core-light">
            <stop stopColor="#bd663b" stopOpacity=".3" />
            <stop offset="1" stopColor="#bd663b" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="cli-core-top" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#704631" />
            <stop offset="1" stopColor="#2c201a" />
          </linearGradient>
          <linearGradient id="cli-core-left" x1="0" y1="0" x2="0.85" y2="1">
            <stop stopColor="#a7613d" />
            <stop offset="1" stopColor="#633821" />
          </linearGradient>
          <linearGradient id="cli-core-right" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#643b2a" />
            <stop offset="1" stopColor="#302019" />
          </linearGradient>
        </defs>
        {/* A grounded work surface, with no extra captions or floating labels. */}
        <ellipse
          cx="300"
          cy="191"
          rx="256"
          ry="149"
          fill="url(#cli-core-light)"
        />
        <path d="M0 173H600V345H0Z" fill="url(#cli-core-grid)" />
        <path
          d="M300 160 475 247 300 334 125 247Z"
          fill="#171310"
          stroke="#4b352a"
        />
        <path
          d="M125 247 300 334 475 247"
          fill="none"
          stroke="#78503a"
          strokeDasharray="3 7"
        />

        {/* 01 — baseboard and environment. */}
        <CorePart chapter="install" phase={phase('install')}>
          <path className="cli-core-left" d="M135 229 300 311V325L135 243Z" />
          <path className="cli-core-right" d="M300 311 465 229V243L300 325Z" />
          <path
            className="cli-core-face"
            d="M300 147 465 229 300 311 135 229Z"
          />
          <path className="cli-core-rim" d="M135 229 300 311 465 229" />
          <g
            className="cli-core-detail"
            transform="translate(300 229) matrix(1 .5 -1 .5 0 0)"
          >
            <path d="M-79-60H79V60H-79Z" className="cli-core-inset" />
            <path
              d="M-72-49H72M-72 49H72M-72-39V39M72-39V39"
              strokeDasharray="5 6"
            />
            <path d="M-51-25H51V25H-51Z" className="cli-core-inset" />
            <path d="M-33-12-18 0-33 12M-9 12H14" strokeWidth="3" />
            <path d="M32-12H41M32-2H41M32 8H41" />
            <path
              d="M-64-34H-55V-25H-64ZM55 25H64V34H55Z"
              className="cli-core-solid"
            />
          </g>
          <path
            className="cli-core-detail"
            d="M157 250 209 276M391 276 443 250"
            strokeWidth="2"
            strokeDasharray="3 4"
          />
        </CorePart>

        {/* 02 — configuration side panel. The panel is flush with the chassis. */}
        <CorePart chapter="configure" phase={phase('configure')}>
          <path className="cli-core-left" d="M158 129 300 200V302L158 231Z" />
          <path className="cli-core-rim" d="M158 129 300 200V302" />
          <g
            className="cli-core-detail"
            transform="translate(174 151) matrix(1 .5 0 1 0 0)"
          >
            <path className="cli-core-inset" d="M0 0H110V72H0Z" />
            <path d="M0 14H110M8 7H15M20 7H27M32 7H39" />
            <path d="M12 29H32M12 40H40M12 51H28M12 62H36" strokeWidth="2" />
            <path d="M48 28H97M48 40H97M48 52H97M48 64H83" strokeWidth="1.6" />
            <path
              d="M59 24H66V32H59ZM79 36H86V44H79ZM67 48H74V56H67Z"
              className="cli-core-solid"
            />
          </g>
        </CorePart>
        {/* 03 — data memory bank, on the other face of the same enclosure. */}
        <CorePart chapter="data" phase={phase('data')}>
          <path className="cli-core-right" d="M300 200 442 129V231L300 302Z" />
          <path className="cli-core-rim" d="M300 302 442 231V129" />
          <g
            className="cli-core-detail"
            transform="translate(316 207) matrix(1 -.5 0 1 0 0)"
          >
            <path d="M0 0H110V71H0Z" className="cli-core-inset" />
            {[0, 1, 2].map((row) => (
              <g key={row} transform={`translate(8 ${7 + row * 20})`}>
                <rect width="94" height="15" className="cli-core-bay" />
                <path
                  d="M7 5H13V11H7ZM20 5H54V11H20Z"
                  className="cli-core-solid"
                />
                <path d="M66 5H83M66 10H83" />
              </g>
            ))}
          </g>
        </CorePart>
        {/* 04 — the compute die, inset into a single upper deck. */}
        <CorePart chapter="train" phase={phase('train')}>
          <path
            className="cli-core-face"
            d="M300 58 442 129 300 200 158 129Z"
          />
          <path className="cli-core-rim" d="M158 129 300 200 442 129" />
          <g
            className="cli-core-detail"
            transform="translate(300 129) matrix(1.42 .71 -1.42 .71 0 0)"
          >
            <path d="M-48-42H48V42H-48Z" className="cli-core-inset" />
            <path d="M-27-27H27V27H-27Z" className="cli-core-die" />
            <path d="M-18-18H18V18H-18ZM-11-11H11V11H-11Z" strokeWidth="1.8" />
            <path d="M-6-6H6V6H-6Z" className="cli-core-solid" />
            {[-20, -10, 0, 10, 20].map((pin) => (
              <path
                key={pin}
                d={`M${pin} -27V-39M${pin} 27V39M-27 ${pin}H-43M27 ${pin}H43`}
              />
            ))}
            <path
              d="M-42-35H-36V-29H-42ZM36 29H42V35H36Z"
              className="cli-core-solid"
            />
          </g>
        </CorePart>
        {/* 05 — front-facing validation indicator, not another plate. */}
        <CorePart chapter="check" phase={phase('check')}>
          <g transform="translate(199 226) matrix(1 .5 0 1 0 0)">
            <path d="M0 0H79V36H0Z" className="cli-core-face" />
            <g className="cli-core-detail">
              <path d="M8 6H35V30H8Z" className="cli-core-inset" />
              <path d="M14 17 20 23 29 12" strokeWidth="2.7" />
              <path d="M44 10H69M44 18H64M44 26H69" strokeWidth="1.7" />
              <circle cx="72" cy="7" r="2" className="cli-core-solid" />
            </g>
          </g>
        </CorePart>
        {/* 06 — trained adapter, docked into the upper socket. */}
        <CorePart chapter="adapter" phase={phase('adapter')}>
          <path className="cli-core-left" d="M245 119 300 147V165L245 137Z" />
          <path className="cli-core-right" d="M300 147 355 119V137L300 165Z" />
          <path
            className="cli-core-face"
            d="M300 91 355 119 300 147 245 119Z"
          />
          <path className="cli-core-rim" d="M245 119 300 147 355 119" />
          <g
            className="cli-core-detail"
            transform="translate(300 119) matrix(1 .5 -1 .5 0 0)"
          >
            <path d="M-18-14H18V14H-18Z" className="cli-core-inset" />
            <path d="M-9-4-14 0-9 4M9-4 14 0 9 4M-3 7 3-7" strokeWidth="2.3" />
          </g>
        </CorePart>
      </svg>
      <figcaption>
        <strong dir="auto">{tr(step.sceneLabel ?? step.title)}</strong>
        <span>{tr('Illustrative')}</span>
      </figcaption>
    </figure>
  )
}
