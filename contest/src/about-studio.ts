import { SOUP_GLYPH } from '../../src/soup/glyphs.ts'

export const soupLetters = Array.from({ length: 4 }, (_, index) =>
  SOUP_GLYPH.rows.map((row) => row.slice(index * 18, index * 18 + 14)),
)

export type TrailStamp = { id: number; x: number; y: number }
export function appendTrail(
  stamps: TrailStamp[],
  stamp: TrailStamp,
): TrailStamp[] {
  const last = stamps.at(-1)
  if (last && Math.hypot(stamp.x - last.x, stamp.y - last.y) < 56) return stamps
  return [...stamps.slice(-6), stamp]
}
export const toggleExpanded = (current: number | null, next: number) =>
  current === next ? null : next
