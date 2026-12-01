import { useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { motion, useScroll, useTransform } from 'motion/react'
import type { MotionValue } from 'motion/react'
import { missionTraces, traceAsciiField, tracePath } from './about-signal'
import type { MissionTrace } from './about-signal'
import './AboutMissionSignal.css'

const artwork = (trace: MissionTrace) => ({
  ...trace,
  path: tracePath(trace),
  field: traceAsciiField(trace),
})
const desktop = artwork(missionTraces.desktop)
const mobile = artwork(missionTraces.mobile)

const reduceQuery = '(prefers-reduced-motion: reduce)'
function subscribeToReducedMotion(notify: () => void) {
  const media = matchMedia(reduceQuery)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}
const getReducedMotion = () => matchMedia(reduceQuery).matches

function Trace({
  geometry,
  className,
  length,
  completion,
  reduced,
}: {
  geometry: ReturnType<typeof artwork>
  className: string
  length: MotionValue<number>
  completion: MotionValue<number>
  reduced: boolean
}) {
  const start = geometry.points[0]
  const end = geometry.points[geometry.points.length - 1]
  return (
    <svg
      className={className}
      viewBox={`0 0 ${geometry.width} ${geometry.height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
      fill="none"
    >
      <path className="mission-signal-ascii" d={geometry.field} />
      <path className="mission-signal-track" d={geometry.path} />
      <path className="mission-signal-track-dashes" d={geometry.path} />
      <motion.path
        className="mission-signal-copper"
        d={geometry.path}
        style={{ pathLength: reduced ? 1 : length }}
      />
      <rect
        className="mission-signal-pad"
        x={start[0] - 5}
        y={start[1] + 8}
        width="10"
        height="10"
      />
      <motion.g style={{ opacity: reduced ? 1 : completion }}>
        <rect
          className="mission-signal-pad-outline"
          x={end[0] - 9}
          y={end[1] - 26}
          width="18"
          height="18"
        />
        <rect
          className="mission-signal-pad"
          x={end[0] - 4}
          y={end[1] - 21}
          width="8"
          height="8"
        />
      </motion.g>
    </svg>
  )
}

/** Scroll-driven pathLength technique adapted from Skiper 19 by Skiper UI
 * (@gurvinder-singh02, https://gxuri.me). Original Soup trace geometry,
 * responsive compositions, palette and glyph field; see public/licenses.
 */
export default function AboutMissionSignal({
  target,
}: {
  target: RefObject<HTMLElement | null>
}) {
  const reduced = useSyncExternalStore(
    subscribeToReducedMotion,
    getReducedMotion,
    () => true,
  )
  const { scrollYProgress } = useScroll({
    target,
    offset: ['start 96%', 'end 15%'],
  })
  const length = useTransform(scrollYProgress, [0, 1], [0.035, 1])
  const completion = useTransform(length, [0.88, 1], [0.12, 1])
  return (
    <div
      className="about-mission-signal"
      aria-hidden="true"
      data-motion={reduced ? 'static' : 'scroll'}
    >
      <Trace
        geometry={desktop}
        className="mission-signal-desktop"
        length={length}
        completion={completion}
        reduced={reduced}
      />
      <Trace
        geometry={mobile}
        className="mission-signal-mobile"
        length={length}
        completion={completion}
        reduced={reduced}
      />
    </div>
  )
}
