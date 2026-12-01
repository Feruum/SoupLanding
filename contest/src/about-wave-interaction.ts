import { asciiGlyphPath } from './about-editorial'
import type { AsciiGlyph } from './about-editorial'
import { attachParticleField } from '../../src/soup/motion/particle-field'

/** Keep the scroll-linked transform and the exact original ASCII artwork. */
export function attachWaveInteraction(
  surface: HTMLDivElement,
  path: SVGPathElement,
  glyphs: readonly AsciiGlyph[],
  restPath: string,
) {
  return attachParticleField({
    surface,
    coordinates: path,
    groups: [{ path, points: glyphs, restPath }],
    drawPoint: asciiGlyphPath,
    radius: (width) => Math.max(58, Math.min(116, width * 0.18)),
    stateKey: 'waveState',
    pressedKey: 'wavePressed',
  })
}
