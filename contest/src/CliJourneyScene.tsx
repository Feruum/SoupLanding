import type { GuideStep } from './cli-journey'
import { journeySceneStation } from './cli-journey'

type LayerPhase = 'complete' | 'active' | 'pending'

const centerX = 300
const layerY = (index: number) => 286 - index * 44

function layerPhase(index: number, active: number): LayerPhase {
  if (index === active) return 'active'
  return index < active ? 'complete' : 'pending'
}

// Each chapter has its own surface pattern, cut into a common 2:1 projection.
// No external illustrations or animated textures are needed.
function LayerEtching({ chapter }: { chapter: string }) {
  return (
    <g
      className="cli-model-etch"
      transform="matrix(1.3 .65 -1.3 .65 0 0)"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
    >
      <path
        className="cli-model-etch-frame"
        d="M-41 -27V-41H-27M27 -41H41V-27M41 27V41H27M-27 41H-41V27"
      />
      {chapter === 'install' && (
        <>
          <rect
            className="cli-model-inset"
            x="-31"
            y="-25"
            width="62"
            height="50"
          />
          <path d="M-31 -15H31M-22 -7l9 9-9 9M-7 11H9" strokeWidth="2.8" />
          <path d="M-24 -20H-20M-15 -20H-11M-6 -20H-2M14 18H24" />
          <path d="M-36 -16V16M36 -16V16" strokeDasharray="3 4" />
        </>
      )}
      {chapter === 'configure' && (
        <>
          <rect
            className="cli-model-inset"
            x="-32"
            y="-29"
            width="64"
            height="58"
          />
          <path d="M-32 -17H32M-23 -23H-10M-23 -8H23M-23 5H23M-23 18H23" />
          <path
            className="cli-model-solid"
            d="M-14 -12H-5V-4H-14ZM7 1H16V9H7ZM-3 14H6V22H-3Z"
          />
          <path d="M-38 -14V14M38 -14V14" strokeDasharray="3 4" />
        </>
      )}
      {chapter === 'data' && (
        <>
          <rect
            className="cli-model-inset"
            x="-32"
            y="-27"
            width="64"
            height="54"
          />
          {[0, 1, 2, 3].map((row) => (
            <g key={row} transform={`translate(0 ${-20 + row * 12})`}>
              <rect className="cli-model-solid" x="-25" width="8" height="7" />
              <path
                d="M-11 3H8M13 3H25"
                strokeDasharray={row % 2 ? '8 3' : undefined}
              />
            </g>
          ))}
        </>
      )}
      {chapter === 'train' && (
        <>
          <rect
            className="cli-model-inset"
            x="-23"
            y="-23"
            width="46"
            height="46"
          />
          <rect x="-15" y="-15" width="30" height="30" strokeWidth="2.5" />
          <path d="M-7 -7H7V7H-7Z" className="cli-model-solid" />
          {[0, 1, 2, 3, 4].map((pin) => {
            const p = -16 + pin * 8
            return (
              <path
                key={pin}
                d={`M${p} -23V-36M${p} 23V36M-23 ${p}H-36M23 ${p}H36`}
              />
            )
          })}
          <path
            d="M-37 -37H-31V-31H-37ZM31 31H37V37H31Z"
            className="cli-model-solid"
          />
        </>
      )}
      {chapter === 'check' && (
        <>
          <rect
            className="cli-model-inset"
            x="-34"
            y="-26"
            width="68"
            height="52"
          />
          <path
            d="M-25 17V-17M-25 17H24M-25 5H24M-25 -7H24M-12 -17V17M1 -17V17M14 -17V17"
            className="cli-model-etch-frame"
          />
          <path d="M-22 9L-12 3-3 7 8-7 20-13" strokeWidth="2.8" />
          <circle className="cli-model-solid" cx="20" cy="-13" r="3.5" />
        </>
      )}
      {chapter === 'adapter' && (
        <>
          <path
            className="cli-model-inset"
            d="M-26 -29H17L29 -17V25L23 31H-26Z"
          />
          <path d="M17 -29V-17H29M-18 20H21M-18 26H21" />
          <path
            d="M-10 -11H-18V11H-10M11 -11H19V11H11M-3 0 1 4 9 -5"
            strokeWidth="2.7"
          />
          <path d="M-17 -34V-29M-6 -34V-29M5 -34V-29M-17 31V36M-6 31V36M5 31V36" />
        </>
      )}
    </g>
  )
}

function ModelLayer({
  chapter,
  index,
  phase,
}: {
  chapter: string
  index: number
  phase: LayerPhase
}) {
  return (
    <g
      className="cli-model-layer"
      data-layer={chapter}
      data-phase={phase}
      transform={`translate(${centerX} ${layerY(index)})`}
    >
      <path className="cli-model-side-left" d="M-124 4-8 62V76L-124 18Z" />
      <path className="cli-model-side-right" d="M8 62 124 4V18L8 76Z" />
      <path className="cli-model-front" d="M-8 62H8V76H-8Z" />
      <path
        className="cli-model-face"
        d="M-8-62H8L124-4V4L8 62H-8L-124 4V-4Z"
      />
      <path className="cli-model-rim" d="M-124 4-8 62H8L124 4" />
      {phase !== 'pending' && (
        <>
          <path
            className="cli-model-side-detail"
            d="M-102 22-28 59M-102 28-28 65M28 59 102 22M28 65 102 28"
          />
          <LayerEtching chapter={chapter} />
        </>
      )}
    </g>
  )
}

function LayerLabel({
  chapter,
  index,
  label,
  phase,
}: {
  chapter: string
  index: number
  label: string
  phase: LayerPhase
}) {
  const left = index % 2 === 0
  const labelX = left ? 122 : 456
  return (
    <g
      className="cli-model-label"
      data-layer={chapter}
      data-phase={phase}
      transform={`translate(0 ${layerY(index)})`}
    >
      <path d={left ? 'M136 0H176' : 'M424 0H448'} />
      <rect x={left ? 132 : 444} y="-3" width="6" height="6" />
      <text
        className="cli-model-label-index"
        x={labelX}
        y="-8"
        textAnchor={left ? 'end' : 'start'}
      >
        {String(index + 1).padStart(2, '0')}
      </text>
      <text
        className="cli-model-label-name"
        x={labelX}
        y="12"
        textAnchor={left ? 'end' : 'start'}
      >
        {label}
      </text>
    </g>
  )
}

/** A single exploded model assembly: completed plates, an illuminated current
 * chapter, and wireframe plates for the remaining chapters. */
export function CliJourneyScene({
  active,
  steps,
}: {
  active: number
  steps: readonly GuideStep[]
}) {
  const step = steps[active]
  const station = journeySceneStation(step.id)
  const count = String(steps.length).padStart(2, '0')
  const current = String(active + 1).padStart(2, '0')
  return (
    <figure
      className="cli-scene"
      data-station={station}
      data-step={active}
      data-chapter={step.id}
    >
      <div className="cli-scene-head">
        <span>
          <i /> WORKFLOW / LOCAL
        </span>
        <span>
          {current} / {count}
        </span>
      </div>
      <svg viewBox="0 -14 600 394" className="cli-scene-svg" aria-hidden="true">
        <defs>
          <pattern
            id="cli-model-grid"
            width="32"
            height="32"
            patternUnits="userSpaceOnUse"
            patternTransform="matrix(1 .5 -1 .5 0 0)"
          >
            <path
              d="M32 0H0V32"
              fill="none"
              stroke="#8d6a55"
              strokeOpacity=".13"
            />
          </pattern>
          <radialGradient id="cli-model-light">
            <stop stopColor="#a9512f" stopOpacity=".32" />
            <stop offset="1" stopColor="#a9512f" stopOpacity="0" />
          </radialGradient>
          <linearGradient
            id="cli-model-active-face"
            x1="0"
            y1="0"
            x2="1"
            y2="1"
          >
            <stop stopColor="#583725" />
            <stop offset="1" stopColor="#2d2019" />
          </linearGradient>
          <linearGradient
            id="cli-model-active-left"
            x1="0"
            y1="0"
            x2="1"
            y2="1"
          >
            <stop stopColor="#a55a35" />
            <stop offset="1" stopColor="#683b28" />
          </linearGradient>
          <linearGradient
            id="cli-model-active-right"
            x1="0"
            y1="0"
            x2="1"
            y2="1"
          >
            <stop stopColor="#6d3b27" />
            <stop offset="1" stopColor="#40261b" />
          </linearGradient>
        </defs>
        <path d="M0 266H600V380H0Z" fill="url(#cli-model-grid)" />
        <ellipse
          cx={centerX}
          cy={layerY(active)}
          rx="208"
          ry="112"
          fill="url(#cli-model-light)"
        />
        <path
          d="M300 18V344M176 66V290M424 66V290"
          className="cli-model-axis"
        />
        {steps.map((chapter, index) =>
          index === active ? null : (
            <ModelLayer
              key={chapter.id}
              chapter={chapter.id}
              index={index}
              phase={layerPhase(index, active)}
            />
          ),
        )}
        {/* Render the opaque current plate above the ghost outlines, so the
            outlines never cut across its face or the chapter-specific detail. */}
        <ModelLayer
          key={step.id}
          chapter={step.id}
          index={active}
          phase="active"
        />
        {steps.map((chapter, index) => (
          <LayerLabel
            key={chapter.id}
            chapter={chapter.id}
            index={index}
            phase={layerPhase(index, active)}
            label={chapter.navLabel ?? chapter.title}
          />
        ))}
      </svg>
      <figcaption>
        <strong>{step.sceneLabel ?? step.title}</strong>
        <span>Illustrative workflow</span>
      </figcaption>
    </figure>
  )
}
