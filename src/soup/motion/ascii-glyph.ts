export type AsciiGlyph = {
  x: number
  y: number
  type: 'dot' | 'colon' | 'plus' | 'slash'
}

/** Translate the original glyph without changing its miniature pixel shape. */
export function asciiGlyphPath(
  glyph: AsciiGlyph,
  x = glyph.x,
  y = glyph.y,
  size = 1,
) {
  const one = size
  const two = 2 * size
  const five = 5 * size
  const dot = 1.5 * size
  switch (glyph.type) {
    case 'dot':
      return `M${x} ${y}h${dot}v${dot}h-${dot}z`
    case 'colon':
      return `M${x} ${y - two}h${one}v${one}h-${one}zM${x} ${y + two}h${one}v${one}h-${one}z`
    case 'plus':
      return `M${x - two} ${y}h${five}v${one}h-${five}zM${x} ${y - two}h${one}v${five}h-${one}z`
    case 'slash':
      return `M${x - one} ${y + two}h${one}v${one}h-${one}zM${x} ${y}h${one}v${two}h-${one}zM${x + one} ${y - two}h${one}v${two}h-${one}z`
  }
}
