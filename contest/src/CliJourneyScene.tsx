import { useId } from 'react'
import type { CSSProperties } from 'react'
import type { GuideStep } from './cli-journey'
import { journeySceneStation } from './cli-journey'
import {
  neuralAdapter,
  neuralArrivals,
  neuralEdges,
  neuralLayers,
  neuralPath,
  neuralSignalCycle,
  neuralStage,
} from './cli-neural-network'
import { useLocale } from './locale'
import { useInViewMotion } from './motion'

export function CliJourneyScene({
  active,
  steps,
}: {
  active: number
  steps: readonly GuideStep[]
}) {
  const { tr, language } = useLocale()
  const step = steps[active]
  const { mode, phases, routes } = neuralStage(step.id)
  const canvas = useInViewMotion(0.15)
  const id = useId()
  const grid = `${id}-grid`
  const haze = `${id}-haze`

  return (
    <figure
      className="cli-scene"
      data-scene="neural-network"
      data-network-mode={mode}
      data-station={journeySceneStation(step.id)}
      data-step={active}
      data-chapter={step.id}
      lang={language}
    >
      <div className="cli-scene-head">
        <span>
          <i /> {tr('Neural network')}
        </span>
        <span>
          {String(active + 1).padStart(2, '0')} /{' '}
          {String(steps.length).padStart(2, '0')}
        </span>
      </div>
      <div
        ref={canvas}
        className="cli-neural-canvas"
        style={{ '--neural-cycle': `${neuralSignalCycle}ms` } as CSSProperties}
        aria-hidden="true"
      >
        <svg viewBox="0 0 600 330" className="cli-scene-svg" focusable="false">
          <defs>
            <pattern
              id={grid}
              width="16"
              height="16"
              patternUnits="userSpaceOnUse"
            >
              <path d="M0 0h1.2v1.2H0z" className="cli-neural-grid-dot" />
            </pattern>
            <radialGradient id={haze} cx="50%" cy="48%" r="56%">
              <stop stopColor="#714126" stopOpacity=".46" />
              <stop offset="1" stopColor="#714126" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="600" height="330" fill={`url(#${haze})`} />
          <rect x="20" y="22" width="560" height="264" fill={`url(#${grid})`} />
          <path
            d="M20 38V22H36M564 22H580V38M20 270V286H36M564 286H580V270"
            className="cli-neural-frame"
          />
          <path d="M28 165H572" className="cli-neural-axis" />
          {neuralLayers.map(({ x }) => (
            <path key={x} d={`M${x} 40V286`} className="cli-neural-axis" />
          ))}

          {neuralEdges.map(({ from, to, path }) => (
            <path
              key={`${from.id}:${to.id}`}
              className="cli-neural-edge"
              data-phase={
                phases[from.layer] === 'pending' ||
                phases[to.layer] === 'pending'
                  ? 'pending'
                  : phases[from.layer] === 'active' ||
                      phases[to.layer] === 'active'
                    ? 'active'
                    : 'complete'
              }
              d={path}
            />
          ))}

          <g className="cli-neural-port">
            {neuralLayers[0].nodes.map(({ id, x, y }) => (
              <g key={id}>
                <path d={`M35 ${y}H${x}`} />
                <rect x="32" y={y - 3} width="6" height="6" />
              </g>
            ))}
          </g>
          {mode === 'adapter' && (
            <g className="cli-neural-adapter">
              {neuralLayers.at(-1)!.nodes.map((node) => (
                <path key={node.id} d={neuralPath([node, neuralAdapter])} />
              ))}
              <path
                d="M553 156H567L570 159V171L567 174H553L550 171V159Z"
                className="cli-neural-adapter-shell"
              />
              <path
                d="M556 165H564M560 161V169"
                className="cli-neural-adapter-mark"
              />
            </g>
          )}

          <g key={`routes-${mode}`}>
            {routes.map(({ nodes, direction, delay }) => {
              const path = neuralPath(nodes)
              return (
                <g
                  key={path}
                  className="cli-neural-route"
                  data-direction={direction}
                  style={{ '--signal-delay': `${delay}ms` } as CSSProperties}
                >
                  <path className="cli-neural-route-line" d={path} />
                  <path
                    className="cli-neural-route-flare"
                    d={path}
                    pathLength="100"
                  />
                  <rect
                    className="cli-neural-signal"
                    x="-4"
                    y="-4"
                    width="8"
                    height="8"
                    style={{ offsetPath: `path("${path}")` }}
                  />
                </g>
              )
            })}
          </g>

          {neuralLayers.map(({ x, nodes }, layer) => (
            <g key={x} className="cli-neural-layer" data-phase={phases[layer]}>
              {nodes.map(({ id, x, y }, index) => (
                <g
                  className="cli-neural-node"
                  key={id}
                  transform={`translate(${x} ${y})`}
                >
                  <path
                    className="cli-neural-node-shell"
                    d="M-6-10H6L10-6V6L6 10H-6L-10 6V-6Z"
                  />
                  <path
                    className="cli-neural-node-detail"
                    d="M-5-7H5M-7-4V4M7-4V4M-5 7H5"
                  />
                  <rect
                    className="cli-neural-node-center"
                    x="-2.7"
                    y="-2.7"
                    width="5.4"
                    height="5.4"
                  />
                  {mode === 'train' &&
                    layer > 0 &&
                    layer < 4 &&
                    index % 2 === layer % 2 && (
                      <path
                        className="cli-neural-weight"
                        d="M-14-6V-13H-7M14 6V13H7"
                      />
                    )}
                </g>
              ))}
            </g>
          ))}
          <g key={`activations-${mode}`}>
            {routes.map((route) => (
              <g
                key={neuralPath(route.nodes)}
                className="cli-neural-activations"
                data-direction={route.direction}
              >
                {neuralArrivals(route).map(({ node, time }) => (
                  <g key={node.id} transform={`translate(${node.x} ${node.y})`}>
                    <g
                      className="cli-neural-activation"
                      style={{ '--signal-delay': `${time}ms` } as CSSProperties}
                    >
                      <circle r={node.layer < 0 ? 6 : 13} />
                      <rect x="-4" y="-4" width="8" height="8" />
                    </g>
                  </g>
                ))}
              </g>
            ))}
          </g>
          <g className="cli-neural-labels" textAnchor="middle">
            <text x="92" y="310">
              {tr('Input')}
            </text>
            <text x="298" y="310">
              {tr('Hidden layers')}
            </text>
            <text x="504" y="310">
              {tr('Output')}
            </text>
          </g>
        </svg>
      </div>
      <figcaption>
        <strong dir="auto">{tr(step.sceneLabel ?? step.title)}</strong>
        <span>{tr('Illustrative')}</span>
      </figcaption>
    </figure>
  )
}
