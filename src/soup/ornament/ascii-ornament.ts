import { OYU_ROWS } from './bitmap.ts'
import { asciiGlyphPath } from '../motion/ascii-glyph.ts'
import type { AsciiGlyph } from '../motion/ascii-glyph.ts'

// Sample the original ram-horn silhouette on a symmetric grid. Individual
// strokes are the same dots, colons, crosses and slashes as the About field.
const cell = 4
export const ornamentWidth = OYU_ROWS[0].length * cell
export const ornamentHeight = OYU_ROWS.length * cell
const gap = 71
export const ornamentPitch = ornamentWidth + gap
export const ornamentDisplayHeight = 59
export const ornamentDisplayPitch =
  (ornamentPitch * ornamentDisplayHeight) / ornamentHeight

export function ornamentCount(width: number) {
  return Math.ceil(width / ornamentDisplayPitch) + 2
}

export const ornamentGlyphs: AsciiGlyph[] = []
for (let y = 0; y < OYU_ROWS.length; y += 2) {
  for (let x = 0; x < OYU_ROWS[0].length; x += 2) {
    if (OYU_ROWS[y][x] !== '1') continue
    const symmetricX = Math.abs(x - 32)
    const tone = (symmetricX * 13 + y * 7) % 11
    ornamentGlyphs.push({
      x: (x + 0.5) * cell,
      y: (y + 0.5) * cell,
      type:
        tone < 3 ? 'dot' : tone < 6 ? 'colon' : tone < 10 ? 'plus' : 'slash',
    })
  }
}

// Slightly larger glyphs keep the small, repeated silhouette legible.
export const ornamentGlyphPath = (
  glyph: AsciiGlyph,
  x = glyph.x,
  y = glyph.y,
) => asciiGlyphPath(glyph, x, y, 1.75)

export function createOrnamentGroups(count: number) {
  return Array.from({ length: count }, (_, index) => {
    const shift = index * ornamentPitch
    const points = ornamentGlyphs.map((glyph) => ({
      ...glyph,
      x: glyph.x + shift,
    }))
    return {
      points,
      restPath: points.map((point) => ornamentGlyphPath(point)).join(''),
    }
  })
}
