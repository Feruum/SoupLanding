import { useId } from 'react'
import type { CSSProperties } from 'react'
import { PIXEL_ICONS } from '../../src/soup/PixelIcon'
import type { PixelIconName } from '../../src/soup/PixelIcon'

const ink = 'var(--lab-ink)'
const board = 'var(--diagram-board)'
const fill = 'var(--diagram-fill)'
const line = 'var(--diagram-line)'
const surface = 'var(--surface)'
const muted = 'var(--muted)'

function Glyph({
  name,
  x,
  y,
  size,
  color = ink,
}: {
  name: PixelIconName
  x: number
  y: number
  size: number
  color?: string
}) {
  return (
    <svg
      x={x}
      y={y}
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill={color}
      shapeRendering="crispEdges"
    >
      <path d={PIXEL_ICONS[name]} />
    </svg>
  )
}

/** Repeating pixels depict weights, not actual parameter values. */
function Matrix({
  x,
  y,
  cols,
  rows,
  unit = 6,
  seed = 0,
  color = ink,
}: {
  x: number
  y: number
  cols: number
  rows: number
  unit?: number
  seed?: number
  color?: string
}) {
  return (
    <g transform={`translate(${x} ${y})`}>
      {Array.from({ length: cols * rows }, (_, i) => (
        <rect
          key={i}
          x={(i % cols) * unit}
          y={Math.floor(i / cols) * unit}
          width={unit - 1}
          height={unit - 1}
          fill={color}
          opacity={
            0.24 + ((i * 17 + Math.floor(i / cols) * 7 + seed * 13) % 8) / 10
          }
        />
      ))}
    </g>
  )
}

function Board({
  children,
  height = 300,
}: {
  children: React.ReactNode
  height?: number
}) {
  const id = useId()
  return (
    <>
      <defs>
        <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse">
          <rect x="0" y="0" width="1.4" height="1.4" fill={line} />
        </pattern>
      </defs>
      <path
        d={`M22 8H738L752 22V${height - 22}L738 ${height - 8}H22L8 ${height - 22}V22Z`}
        fill={board}
        stroke={line}
      />
      <path
        d={`M22 8H738L752 22V${height - 22}L738 ${height - 8}H22L8 ${height - 22}V22Z`}
        fill={`url(#${id})`}
        opacity=".55"
      />
      {[26, 734].flatMap((x) =>
        [26, height - 26].map((y) => (
          <g key={x + ':' + y}>
            <rect
              x={x - 5}
              y={y - 5}
              width="10"
              height="10"
              fill={fill}
              stroke={line}
            />
            <path
              d={`M${x - 2} ${y}h4M${x} ${y - 2}v4`}
              stroke={ink}
              opacity=".65"
            />
          </g>
        )),
      )}
      {children}
    </>
  )
}

function Traces({
  paths,
  bright = false,
}: {
  paths: string[]
  bright?: boolean
}) {
  return (
    <g
      fill="none"
      stroke={bright ? ink : line}
      strokeWidth={bright ? 2 : 1.4}
      opacity={bright ? 0.85 : 0.75}
    >
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </g>
  )
}

function ChipFrame({
  x,
  y,
  width,
  height,
  active,
}: {
  x: number
  y: number
  width: number
  height: number
  active: boolean
}) {
  const pins = Array.from({ length: 10 }, (_, i) => i)
  return (
    <g transform={`translate(${x} ${y})`}>
      {pins.map((i) => (
        <g key={i} fill={line}>
          <rect x={12 + (i * (width - 24)) / 9} y="-9" width="5" height="10" />
          <rect
            x={12 + (i * (width - 24)) / 9}
            y={height - 1}
            width="5"
            height="10"
          />
        </g>
      ))}
      {Array.from({ length: 8 }, (_, i) => (
        <g key={i} fill={line}>
          <rect x="-9" y={12 + (i * (height - 28)) / 7} width="10" height="5" />
          <rect
            x={width - 1}
            y={12 + (i * (height - 28)) / 7}
            width="10"
            height="5"
          />
        </g>
      ))}
      <path
        d={`M12 0H${width - 12}L${width} 12V${height - 12}L${width - 12} ${height}H12L0 ${height - 12}V12Z`}
        fill={fill}
        stroke={active ? ink : line}
        strokeWidth="2"
      />
      <rect
        x="11"
        y="11"
        width={width - 22}
        height={height - 22}
        fill={surface}
        stroke={line}
      />
      <path
        d={`M11 30H30V11M${width - 30} 11V30H${width - 11}M11 ${height - 30}H30V${height - 11}M${width - 30} ${height - 11}V${height - 30}H${width - 11}`}
        stroke={ink}
        opacity=".42"
        fill="none"
      />
    </g>
  )
}

export function MemoryArt({
  layers,
  selected,
}: {
  layers: readonly { id: string; index: number; resident: boolean }[]
  selected?: { id: string; index: number }
}) {
  const count = layers.length
  const displayed = layers.slice(0, 8)
  const gap = 5
  const w = Math.min(
    37,
    (223 - (displayed.length - 1) * gap) / Math.max(1, displayed.length),
  )
  const bankWidth =
    displayed.length * w + Math.max(0, displayed.length - 1) * gap
  return (
    <svg
      className="diagram-art memory-vram-slot"
      viewBox="0 0 760 300"
      aria-hidden="true"
      data-layer={selected?.id ?? ''}
      shapeRendering="crispEdges"
    >
      <Board>
        <Traces
          paths={[
            'M27 43H116V59H340V35H472V72H516',
            'M27 257H100V246H337V270H480V229H518',
            'M734 45H690V83H675',
            'M734 254H690V222H675',
            'M332 73V102H385V52H443V98H484',
            'M332 229V198H383V249H454V206H487',
          ]}
        />
        <g transform="translate(42 60)">
          <path
            d="M0 13L13 0H253L266 13V176L253 189H13L0 176Z"
            fill={fill}
            stroke={line}
            strokeWidth="2"
          />
          <rect
            x="12"
            y="13"
            width="242"
            height="163"
            fill={surface}
            stroke={line}
          />
          <text x="23" y="35" className="diagram-label" fill={ink}>
            CPU / RAM
          </text>
          <text
            x="242"
            y="35"
            textAnchor="end"
            className="diagram-label"
            fill={muted}
          >
            {count - (selected ? 1 : 0)} / {count}
          </text>
          <g transform={`translate(${(266 - bankWidth) / 2} 48)`}>
            {displayed.map((layer, index) => (
              <g
                key={layer.id}
                transform={`translate(${index * (w + gap)} 0)`}
                opacity={layer.resident ? 0.58 : 1}
              >
                <rect
                  width={w}
                  height="101"
                  fill={layer.resident ? board : fill}
                  stroke={layer.resident ? ink : line}
                  strokeDasharray={layer.resident ? '4 3' : undefined}
                />
                {!layer.resident && (
                  <Matrix
                    x={4}
                    y={13}
                    cols={Math.max(1, Math.floor((w - 7) / 5))}
                    rows={12}
                    unit={5}
                    seed={layer.index}
                  />
                )}
                {layer.resident && (
                  <path
                    d={`M5 9L${w - 5} 92M${w - 5} 9L5 92`}
                    stroke={ink}
                    strokeDasharray="2 4"
                    opacity=".4"
                  />
                )}
                <rect
                  x={w / 2 - 5}
                  y="103"
                  width="10"
                  height="5"
                  fill={ink}
                  opacity={layer.resident ? 0.4 : 0.8}
                />
                <text
                  x={w / 2}
                  y="121"
                  textAnchor="middle"
                  className="diagram-label"
                  fill={layer.resident ? ink : muted}
                >
                  {String(layer.index + 1).padStart(2, '0')}
                </text>
              </g>
            ))}
          </g>
        </g>
        <g className="diagram-bus">
          {[134, 150, 166, 182].map((y, i) => (
            <path
              key={y}
              d={`M308 ${y}H${366 + i * 4}L${382 + i * 4} ${y - 16}H509`}
              fill="none"
              stroke={selected ? ink : line}
              strokeWidth="2"
              opacity={selected ? 0.85 : 0.55}
            />
          ))}
          <rect
            x="378"
            y="117"
            width="59"
            height="65"
            fill={board}
            stroke={line}
          />
          <Glyph name="arrowRight" x={395} y={135} size={27} />
          <text
            x="407"
            y="205"
            textAnchor="middle"
            className="diagram-label"
            fill={ink}
          >
            STREAM
          </text>
        </g>
        {selected && (
          <g
            key={selected.id}
            className="diagram-packet"
            style={
              { '--travel-x': '185px', '--travel-y': '0px' } as CSSProperties
            }
          >
            <rect
              x="311"
              y="139"
              width="40"
              height="24"
              fill={board}
              stroke={ink}
              strokeWidth="2"
            />
            <Matrix
              x={315}
              y={143}
              cols={6}
              rows={3}
              unit={5}
              seed={selected.index}
            />
          </g>
        )}
        <ChipFrame
          x={518}
          y={59}
          width={185}
          height={188}
          active={Boolean(selected)}
        />
        <text
          x="610"
          y="85"
          textAnchor="middle"
          className="diagram-label"
          fill={ink}
        >
          GPU / VRAM
        </text>
        <rect
          x="548"
          y="99"
          width="125"
          height="108"
          fill={board}
          stroke={selected ? ink : line}
          strokeDasharray={selected ? undefined : '5 4'}
        />
        {selected ? (
          <g key={selected.id} className="diagram-chip-arrival">
            <Matrix
              x={557}
              y={109}
              cols={15}
              rows={11}
              unit={7}
              seed={selected.index}
            />
            <text
              x="610"
              y="198"
              textAnchor="middle"
              className="diagram-label"
              fill={ink}
            >
              LAYER {String(selected.index + 1).padStart(2, '0')}
            </text>
          </g>
        ) : (
          <g opacity=".65">
            <Glyph name="chip" x={585} y={119} size={50} color={muted} />
            <text
              x="610"
              y="190"
              textAnchor="middle"
              className="diagram-label"
              fill={muted}
            >
              EMPTY SLOT
            </text>
          </g>
        )}
        <text
          x="610"
          y="229"
          textAnchor="middle"
          className="diagram-label"
          fill={muted}
        >
          {selected ? '01' : '00'} / 01
        </text>
      </Board>
    </svg>
  )
}

export function PolicyArt({
  allowed,
  gateway,
}: {
  allowed: boolean
  gateway: boolean
}) {
  const decision = allowed ? 'var(--released)' : 'var(--diagram-deny)'
  return (
    <svg
      className="diagram-art wall-art"
      viewBox="0 0 760 280"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <Board height={280}>
        <Traces
          paths={[
            'M28 43H96V55H190V29H275V92',
            'M28 239H92V224H198V251H275V193',
            'M733 47H662V64H573V31H490V86',
            'M733 239H670V226H573V251H490V192',
          ]}
        />
        <g transform="translate(48 68)">
          <path
            d="M0 8L8 0H185L193 8V119H0Z"
            fill={fill}
            stroke={line}
            strokeWidth="2"
          />
          <rect
            x="10"
            y="10"
            width="173"
            height="93"
            fill={surface}
            stroke={line}
          />
          <g fill={ink}>
            <rect x="20" y="19" width="4" height="4" />
            <rect x="28" y="19" width="4" height="4" opacity=".55" />
            <rect x="36" y="19" width="4" height="4" opacity=".3" />
          </g>
          <Glyph
            name={gateway ? 'network' : 'terminal'}
            x={74}
            y={32}
            size={46}
          />
          <path d="M29 84h74M112 84h41" stroke={line} strokeWidth="3" />
          <path d="M-12 119H205V129H-12Z" fill={fill} stroke={line} />
          <text
            x="96"
            y="151"
            textAnchor="middle"
            className="diagram-label"
            fill={ink}
          >
            {gateway ? 'APP / MODEL REQUEST' : 'LOCAL AGENT'}
          </text>
        </g>
        <g>
          <path
            d="M253 130H318M253 145H318M253 160H318"
            stroke={ink}
            strokeWidth="2"
            opacity=".72"
          />
          <path
            d="M443 130H519M443 145H519M443 160H519"
            stroke={allowed ? decision : line}
            strokeDasharray={allowed ? undefined : '6 7'}
            strokeWidth="2"
            opacity={allowed ? 0.88 : 0.4}
          />
          <g
            className="diagram-packet"
            key={'request-' + allowed}
            style={
              { '--travel-x': '65px', '--travel-y': '0px' } as CSSProperties
            }
          >
            <rect
              x="252"
              y="133"
              width="20"
              height="21"
              fill={surface}
              stroke={ink}
            />
            <Glyph name="file" x={255} y={136} size={14} />
          </g>
          {allowed && (
            <g
              className="diagram-packet diagram-packet-exit"
              key="allowed"
              style={
                { '--travel-x': '75px', '--travel-y': '0px' } as CSSProperties
              }
            >
              <rect
                x="443"
                y="133"
                width="20"
                height="21"
                fill={surface}
                stroke={decision}
              />
              <Glyph name="file" x={446} y={136} size={14} color={decision} />
            </g>
          )}
        </g>
        <g transform="translate(317 34)">
          <path
            d="M0 12L12 0H113L125 12V205L113 217H12L0 205Z"
            fill={board}
            stroke={decision}
            strokeWidth="2"
          />
          {Array.from({ length: 9 }, (_, row) =>
            Array.from({ length: 4 }, (_, col) => (
              <rect
                key={row + ':' + col}
                x={7 + col * 29 + (row % 2 ? 3 : 0)}
                y={9 + row * 22}
                width="23"
                height="16"
                fill={fill}
                stroke={line}
              />
            )),
          )}
          <path
            d="M16 50H109V160H16Z"
            fill={surface}
            stroke={decision}
            strokeWidth="2"
          />
          <Glyph name="shield" x={27} y={58} size={70} color={decision} />
          <Glyph
            name={allowed ? 'check' : 'close'}
            x={48}
            y={136}
            size={28}
            color={decision}
          />
          <text
            x="62"
            y="194"
            textAnchor="middle"
            className="diagram-label"
            fill={decision}
          >
            POLICY
          </text>
        </g>
        {!allowed && (
          <g className="diagram-stop" key="stop">
            <path
              d="M300 123v41M290 132l20 24M290 156l20-24"
              stroke={decision}
              strokeWidth="3"
            />
            <rect x="291" y="119" width="5" height="5" fill={decision} />
            <rect x="279" y="145" width="5" height="5" fill={decision} />
            <rect x="292" y="169" width="5" height="5" fill={decision} />
          </g>
        )}
        <g transform="translate(522 64)" opacity={allowed ? 1 : 0.48}>
          {gateway ? (
            <>
              <ChipFrame
                x={20}
                y={10}
                width={152}
                height={127}
                active={allowed}
              />
              <Glyph
                name="chip"
                x={65}
                y={41}
                size={62}
                color={allowed ? decision : muted}
              />
            </>
          ) : (
            <>
              <path
                d="M16 28H82L96 40H177V145H16Z"
                fill={fill}
                stroke={allowed ? decision : line}
                strokeWidth="2"
              />
              <path d="M29 10H95L109 24V115H29Z" fill={surface} stroke={line} />
              <Glyph
                name="file"
                x={64}
                y={37}
                size={45}
                color={allowed ? decision : muted}
              />
            </>
          )}
          <text
            x="96"
            y="164"
            textAnchor="middle"
            className="diagram-label"
            fill={muted}
          >
            {gateway ? 'MODEL' : 'WORKSPACE'}
          </text>
        </g>
        <path
          d="M518 238H710V257H518Z"
          fill={surface}
          stroke={decision}
          opacity=".9"
        />
        <Glyph
          name={allowed ? 'check' : 'close'}
          x={531}
          y={240}
          size={14}
          color={decision}
        />
        <text
          x="622"
          y="251"
          textAnchor="middle"
          className="diagram-label"
          fill={decision}
        >
          {allowed ? 'ALLOW' : 'BLOCK'}
        </text>
      </Board>
    </svg>
  )
}

export function StudioArt({
  index,
  phase,
}: {
  index: number
  phase: 'teach' | 'check' | 'run'
}) {
  return (
    <svg
      className="diagram-art zero-art"
      viewBox="0 0 760 245"
      aria-hidden="true"
      shapeRendering="crispEdges"
    >
      <Board height={245}>
        <Traces
          paths={[
            'M28 35H116V56H238V27H340V53',
            'M28 215H104V192H247V224H410V188',
            'M734 34H654V54H570V31H496V73',
            'M734 214H667V196H546V224H481V179',
          ]}
        />
        <g transform="translate(42 43)">
          {[2, 1, 0].map((i) => (
            <g
              key={i}
              transform={`translate(${i * 14} ${i * 15})`}
              opacity={i === 0 ? 1 : 0.65}
            >
              <path
                d="M0 0H132L150 18V123H0Z"
                fill={i === 0 ? surface : fill}
                stroke={line}
                strokeWidth="2"
              />
              <path d="M132 0V18H150" fill={fill} stroke={line} />
              {i === 0 && (
                <>
                  <Glyph
                    name={phase === 'run' ? 'chat' : 'file'}
                    x={12}
                    y={13}
                    size={25}
                  />
                  <rect x="47" y="18" width="68" height="5" fill={ink} />
                  <path
                    d="M13 54H133M13 68H112M13 82H128M13 97H84"
                    stroke={line}
                    strokeWidth="4"
                  />
                  <rect
                    x="102"
                    y="100"
                    width="31"
                    height="12"
                    fill={fill}
                    stroke={ink}
                  />
                </>
              )}
            </g>
          ))}
          <text
            x="83"
            y="181"
            textAnchor="middle"
            className="diagram-label"
            fill={ink}
          >
            {phase === 'run'
              ? 'INPUT'
              : phase === 'check'
                ? 'TEST SET'
                : 'EXAMPLES'}
          </text>
        </g>
        <g fill="none" stroke={ink} strokeWidth="2" opacity=".75">
          <path d="M218 101H270L300 130H319" />
          <path d="M218 139H319" />
          <path d="M218 177H270L300 148H319" />
          <path d="M443 139H512L537 113H582" />
        </g>
        <g
          className="diagram-packet"
          key={index + ':' + phase}
          style={{ '--travel-x': '96px', '--travel-y': '0px' } as CSSProperties}
        >
          <rect
            x="219"
            y="130"
            width="25"
            height="18"
            fill={board}
            stroke={ink}
          />
          <Matrix x={223} y={134} cols={4} rows={2} unit={4} seed={index} />
        </g>
        <ChipFrame x={320} y={45} width={124} height={158} active />
        <rect x="343" y="68" width="78" height="88" fill={board} stroke={ink} />
        <Matrix x={350} y={75} cols={10} rows={10} unit={7} seed={index + 1} />
        <text
          x="382"
          y="184"
          className="diagram-label"
          fill={ink}
          textAnchor="middle"
        >
          MODEL
        </text>
        <g transform="translate(566 56)">
          <path d="M0 0H146V108H0Z" fill={fill} stroke={ink} strokeWidth="2" />
          <rect
            x="9"
            y="9"
            width="128"
            height="82"
            fill={surface}
            stroke={line}
          />
          <Glyph
            name={
              phase === 'check' ? 'check' : phase === 'run' ? 'chat' : 'layers'
            }
            x={45}
            y={18}
            size={56}
          />
          <path
            d="M62 108V124H38V130H108V124H84V108Z"
            fill={fill}
            stroke={line}
          />
          <text
            x="73"
            y="151"
            textAnchor="middle"
            className="diagram-label"
            fill={ink}
          >
            {phase === 'check'
              ? 'EXPECTED'
              : phase === 'run'
                ? 'ANSWER'
                : 'TARGET'}
          </text>
        </g>
      </Board>
    </svg>
  )
}
