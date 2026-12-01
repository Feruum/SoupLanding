import { PIXEL_ICONS } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'
import type { GuideStep } from './cli-journey'
import { journeySceneStation } from './cli-journey'

function Tile({
  x,
  y,
  w,
  h,
  depth = 10,
}: {
  x: number
  y: number
  w: number
  h: number
  depth?: number
}) {
  return (
    <g transform={`translate(${x} ${y})`} className="cli-scene-tile">
      <path
        className="cli-scene-side-left"
        d={`M${-w} 0 0 ${h} 0 ${h + depth} ${-w} ${depth}Z`}
      />
      <path
        className="cli-scene-side-right"
        d={`M0 ${h} ${w} 0 ${w} ${depth} 0 ${h + depth}Z`}
      />
      <path className="cli-scene-face" d={`M0 ${-h} ${w} 0 0 ${h} ${-w} 0Z`} />
      <path className="cli-scene-edge" d={`M${-w} 0 0 ${h} ${w} 0`} />
    </g>
  )
}

function IsoGlyph({
  x,
  y,
  name,
  scale = 2.6,
}: {
  x: number
  y: number
  name: PixelIconName
  scale?: number
}) {
  return (
    <path
      d={PIXEL_ICONS[name]}
      transform={`translate(${x} ${y}) matrix(1 .5 -1 .5 0 0) scale(${scale}) translate(-8 -8)`}
      fill="currentColor"
    />
  )
}

/** A low-profile document loader: the cards sit in a recessed intake bay,
 * rather than a tall display on an anonymous pedestal. */
function InputLoader({ label }: { label: string }) {
  const sheet = 'M-31 -20H21L31 -10V20H-31Z'
  return (
    <g className="cli-input-loader" data-input-model="file-tray">
      <Tile x={116} y={190} w={82} h={41} />
      <Tile x={116} y={169} w={66} h={33} depth={17} />
      {/* Recessed intake surface and its raised retaining rim. */}
      <path
        d="M116 141 170 168 116 195 62 168Z"
        fill="#1e1713"
        stroke="#a97153"
      />
      <path
        d="M116 145 161 168 116 190 71 168Z"
        fill="#2b2019"
        stroke="#624332"
      />
      <path
        d="M62 168 116 195 170 168"
        fill="none"
        stroke="#e7a583"
        strokeWidth="1.5"
      />
      {/* A shallow stack of clipped-corner data cards, in the same projection as the chip. */}
      <g className="cli-scene-paper">
        <g transform="translate(105 158) matrix(1 .5 -1 .5 0 0)">
          <path d={sheet} fill="#4e3326" stroke="#a77458" strokeWidth="1.5" />
          <path
            d="M-23 -10H17M-23 -3H10M-23 4H21M-23 11H4"
            fill="none"
            stroke="#9f7056"
            strokeWidth="2.5"
          />
        </g>
        <g transform="translate(119 151) matrix(1 .5 -1 .5 0 0)">
          <path d={sheet} fill="#3b2a21" stroke="#c78b6b" strokeWidth="1.5" />
          <path
            d="M21 -20V-10H31"
            fill="#805238"
            stroke="#d49a76"
            strokeWidth="1.2"
          />
          <path
            d="M-23 -11H11M-23 -4H22M-23 3H14M-16 10H22"
            fill="none"
            stroke="#d59b7b"
            strokeWidth="2.7"
          />
          <path d="M-23 -11H-10M-23 3H-10" stroke="#f3b08c" strokeWidth="2.7" />
          <rect
            className="cli-scene-data-line"
            x="-23"
            y="15"
            width="37"
            height="2.5"
            fill="#f3a67f"
          />
        </g>
      </g>
      {/* An actual front intake slot, a readable file-type label and a status LED. */}
      <g transform="translate(56 172) matrix(1 .5 0 1 0 0)">
        <rect width="53" height="12" fill="#1a1410" stroke="#b57856" />
        <text
          className="cli-input-file-label"
          x="5"
          y="9"
          fill="#f6c1a3"
          fontFamily="monospace"
          fontSize="9"
          fontWeight="bold"
        >
          {label}
        </text>
        <rect x="43" y="4" width="4" height="4" fill="#ed916b" />
      </g>
      <g
        transform="translate(124 202) matrix(1 -.5 0 1 0 0)"
        stroke="#bd815e"
        strokeWidth="1.5"
        opacity=".85"
      >
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path key={i} d={`M${3 + i * 7} 2v6`} />
        ))}
      </g>
    </g>
  )
}

/** Original Soup vector geometry. The three connected stations respond to the guide's scroll position. */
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
      <svg viewBox="0 0 600 315" className="cli-scene-svg" aria-hidden="true">
        <defs>
          <pattern
            id="cli-scene-grid"
            width="30"
            height="30"
            patternUnits="userSpaceOnUse"
            patternTransform="matrix(1 .5 -1 .5 0 0)"
          >
            <path
              d="M30 0H0V30"
              fill="none"
              stroke="#8d6a55"
              strokeOpacity=".18"
            />
          </pattern>
          <radialGradient id="cli-scene-light">
            <stop stopColor="#c0512d" stopOpacity=".35" />
            <stop offset="1" stopColor="#c0512d" stopOpacity="0" />
          </radialGradient>
        </defs>
        <ellipse
          cx="300"
          cy="180"
          rx="280"
          ry="140"
          fill="url(#cli-scene-light)"
        />
        <path d="M0 100 600 100 600 315 0 315Z" fill="url(#cli-scene-grid)" />
        <g className="cli-scene-station-glow" fill="url(#cli-scene-light)">
          <ellipse
            className="cli-glow-input"
            cx="116"
            cy="180"
            rx="126"
            ry="75"
          />
          <ellipse
            className="cli-glow-compute"
            cx="300"
            cy="170"
            rx="147"
            ry="86"
          />
          <ellipse
            className="cli-glow-output"
            cx="485"
            cy="180"
            rx="126"
            ry="75"
          />
        </g>
        <path
          d="M16 204 115 154 486 154 584 204 486 255 115 255Z"
          fill="#211c18"
          stroke="#80583f"
        />
        <path
          d="M16 204 115 255 486 255 584 204V214L486 265H115L16 214Z"
          fill="#2c2019"
          stroke="#80583f"
        />
        <path
          d="M115 206H486M115 225H486"
          fill="none"
          stroke="#6f4934"
          strokeWidth="1.5"
        />
        <g className="cli-scene-module cli-scene-input">
          <InputLoader
            label={
              step.id === 'install'
                ? 'ENV'
                : step.id === 'data'
                  ? 'JSONL'
                  : 'YAML'
            }
          />
        </g>
        <g className="cli-scene-module cli-scene-compute">
          <Tile x={300} y={190} w={99} h={49} depth={15} />
          <Tile x={300} y={169} w={90} h={45} depth={20} />
          <Tile x={300} y={146} w={90} h={45} depth={20} />
          <path
            d="M300 114 364 146 300 178 236 146Z"
            fill="#201915"
            stroke="#a76b4c"
          />
          <path
            d="M300 118 356 146 300 174 244 146Z"
            fill="none"
            stroke="#684634"
            strokeDasharray="3 3"
          />
          <g transform="translate(230 166) matrix(1 .5 0 1 0 0)">
            <rect width="59" height="12" fill="#171310" stroke="#9c5c40" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <rect
                key={i}
                className="cli-scene-led"
                x={5 + i * 6}
                y="4"
                width="3"
                height="4"
                fill={i % 3 ? '#c9714d' : '#f4a17d'}
                style={{ animationDelay: `${i * 70}ms` }}
              />
            ))}
          </g>
          <g stroke="#966345" strokeWidth="2" opacity=".85">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <path key={i} d={`M${330 + i * 7} ${184 - i * 3.5}v8`} />
            ))}
          </g>
          <IsoGlyph x={300} y={146} name="chip" scale={3.5} />
        </g>
        <g className="cli-scene-module cli-scene-output">
          <Tile x={485} y={194} w={77} h={39} depth={10} />
          <g className="cli-scene-stack">
            <Tile x={485} y={180} w={70} h={35} depth={10} />
            <Tile x={485} y={165} w={65} h={33} depth={10} />
            <Tile x={485} y={150} w={59} h={30} depth={10} />
            <path
              d="M485 126 532 150 485 174 438 150Z"
              fill="#251b16"
              stroke="#a76b4c"
            />
            <IsoGlyph x={485} y={150} name="layers" scale={3.2} />
          </g>
        </g>
        <path d="M116 277H485" stroke="#76513e" strokeDasharray="2 5" />
        <path className="cli-scene-trace cli-scene-trace-in" d="M116 277H300" />
        <path
          className="cli-scene-trace cli-scene-trace-out"
          d="M300 277H485"
        />
        <rect
          className="cli-scene-packet"
          x="112"
          y="274"
          width="8"
          height="6"
          fill="#ffb48d"
        />
        <g className="cli-scene-station-markers">
          <rect
            className="cli-mark-input"
            x="112"
            y="273"
            width="8"
            height="8"
          />
          <rect
            className="cli-mark-compute"
            x="296"
            y="273"
            width="8"
            height="8"
          />
          <rect
            className="cli-mark-output"
            x="481"
            y="273"
            width="8"
            height="8"
          />
        </g>
        <g
          fill="#b19a8a"
          fontSize="12"
          fontFamily="monospace"
          textAnchor="middle"
        >
          <text className="cli-label-input" x="116" y="299">
            INPUT
          </text>
          <text className="cli-label-compute" x="300" y="299">
            TRAIN
          </text>
          <text className="cli-label-output" x="485" y="299">
            OUTPUT
          </text>
        </g>
      </svg>
      <figcaption>
        <strong>{step.sceneLabel ?? step.title}</strong>
        <span>Illustrative workflow</span>
      </figcaption>
    </figure>
  )
}
