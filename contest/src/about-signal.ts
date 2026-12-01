type Point = readonly [number, number]
export type MissionTrace = {
  width: number
  height: number
  points: readonly Point[]
}

/** One continuous copper trace in the whitespace around the mission copy.
 * Separate compositions keep the drawing out of the text at narrow widths. */
export const missionTraces = {
  desktop: {
    width: 1200,
    height: 640,
    points: [
      [1120, 0],
      [1120, 36],
      [1082, 74],
      [707, 74],
      [645, 136],
      [645, 448],
      [589, 504],
      [188, 504],
      [126, 566],
      [126, 640],
    ],
  },
  mobile: {
    width: 360,
    height: 750,
    points: [
      [320, 0],
      [320, 24],
      [342, 46],
      [342, 640],
      [290, 692],
      [88, 692],
      [38, 742],
      [38, 750],
    ],
  },
} as const satisfies Record<string, MissionTrace>

export function tracePath({ points }: MissionTrace): string {
  return points
    .map(([x, y], index) => `${index ? 'L' : 'M'}${x} ${y}`)
    .join(' ')
}

function distanceToSegment(x: number, y: number, a: Point, b: Point) {
  const dx = b[0] - a[0]
  const dy = b[1] - a[1]
  const t = Math.max(
    0,
    Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)),
  )
  return Math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)
}

/** Sparse pixel glyphs follow the actual trace rather than a uniform dot grid.
 * Precomputed once for each size, in a single SVG path; no per-pixel elements. */
export function traceAsciiField(trace: MissionTrace): string {
  const { width, height, points } = trace
  const radius = width < 400 ? 25 : 54
  const step = width < 400 ? 7 : 9
  const marks: string[] = []
  for (let y = step; y < height; y += step) {
    for (let x = step; x < width; x += step) {
      let distance = Infinity
      for (let i = 1; i < points.length; i++)
        distance = Math.min(
          distance,
          distanceToSegment(x, y, points[i - 1], points[i]),
        )
      const density = Math.max(0, 1 - distance / radius)
      if (density < 0.08) continue
      let hash = Math.imul(x + 17, 0x9e3779b1) ^ Math.imul(y + 31, 0x85ebca77)
      hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d)
      const noise = ((hash ^ (hash >>> 15)) >>> 0) / 4294967296
      if (noise > density * 0.9) continue
      if (density > 0.72 && noise < 0.26)
        marks.push(`M${x - 1.5} ${y}h3M${x} ${y - 1.5}v3`)
      else if (density > 0.38 && noise < 0.42)
        marks.push(`M${x} ${y - 1.6}h.7M${x} ${y + 1.6}h.7`)
      else if (density > 0.5) marks.push(`M${x - 1} ${y}h2`)
      else marks.push(`M${x} ${y}h.7`)
    }
  }
  return marks.join('')
}
