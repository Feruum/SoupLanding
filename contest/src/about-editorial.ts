// Original Soup artwork, built from the existing 20 × 20 brand mark.
export const brandSlash = 'M13 4h3v2h-2v3h-2v2h-2v3H8v2H5v-2h2v-3h2V9h2V6h2Z'

// Keep all four layers identical to the shipped 20×20 SVG. At rest the
// kinetic artwork is the actual mark, not a reinterpretation of its pixels.
export const brandMarkLayers = [
  { fill: '#77331e', path: 'M3 1h14v1h2v16h-2v1H3v-1H1V2h2Z' },
  { fill: '#c0512d', path: 'M3 1h14v1h1v14h-1v1H3v-1H2V2h1Z' },
  { fill: '#e07b4f', path: 'M3 1h14v1H3ZM2 2h1v14H2Z' },
  { fill: '#f7d4c4', path: brandSlash },
] as const

export const logoTileSize = 4
export const logoTiles = Array.from({ length: 25 }, (_, index) => {
  const col = index % 5
  const row = Math.floor(index / 5)
  const x = col - 2
  const y = row - 2
  const diagonal = row + col
  return {
    id: `${row}-${col}`,
    x: col * logoTileSize,
    y: row * logoTileSize,
    dx: x * 25 + y * 5,
    dy: y * 20 - x * 3,
    turn: x * 3 - y * 2,
    foldX: x * 20 + (row % 2 === 0 ? -14 : 14),
    foldY: y * 13 - x * 7,
    foldTurn: (row % 2 === 0 ? -1 : 1) * (9 + Math.abs(x) * 2),
    delay: diagonal * 30,
  }
})

export type AsciiKind = 'mission' | 'ground' | 'join'

export const artSize = {
  mission: [1440, 200],
  ground: [560, 350],
  join: [560, 280],
} as const

function noise(x: number, y: number) {
  const a = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return a - Math.floor(a)
}

export type AsciiGlyph = {
  x: number
  y: number
  type: 'dot' | 'colon' | 'plus' | 'slash'
}

export function asciiGlyphs(kind: AsciiKind): AsciiGlyph[] {
  const [width, height] = artSize[kind]
  const step = kind === 'mission' ? 9 : 10
  const glyphs: AsciiGlyph[] = []
  for (let y = 5; y < height; y += step) {
    for (let x = 5; x < width; x += step) {
      const r = noise(x, y)
      let density: number
      if (kind === 'mission') {
        const t = x / width
        const ridge =
          116 +
          25 * Math.sin(t * 12 - 0.7) +
          18 * Math.sin(t * 31 + 0.8) -
          25 * Math.exp(-((t - 0.84) ** 2) / 0.012)
        const distance = Math.abs(y - ridge)
        density = Math.max(0, 1 - distance / 56) * (0.65 + 0.35 * noise(x, 8))
      } else if (kind === 'ground') {
        const distance = ((x - 280) / 247) ** 2 + ((y - 292) / 49) ** 2
        density = Math.max(0, 1 - distance) * 0.8
      } else {
        const distance = ((x - 280) / 240) ** 2 + ((y - 143) / 124) ** 2
        density = Math.max(0, 1 - distance) * 0.52
      }
      if (r > density) continue
      const type = noise(y, x)
      glyphs.push({
        x,
        y,
        type:
          type < 0.6
            ? 'dot'
            : type < 0.84
              ? 'colon'
              : type < 0.95
                ? 'plus'
                : 'slash',
      })
    }
  }
  return glyphs
}

/** Translate the original glyph without changing its miniature pixel shape. */
export function asciiGlyphPath(glyph: AsciiGlyph, x = glyph.x, y = glyph.y) {
  switch (glyph.type) {
    case 'dot':
      return `M${x} ${y}h1.5v1.5h-1.5z`
    case 'colon':
      return `M${x} ${y - 2}h1v1h-1zM${x} ${y + 2}h1v1h-1z`
    case 'plus':
      return `M${x - 2} ${y}h5v1h-5zM${x} ${y - 2}h1v5h-1z`
    case 'slash':
      return `M${x - 1} ${y + 2}h1v1h-1zM${x} ${y}h1v2h-1zM${x + 1} ${y - 2}h1v2h-1z`
  }
}

export function asciiArtwork(kind: AsciiKind) {
  return asciiGlyphs(kind)
    .map((glyph) => asciiGlyphPath(glyph))
    .join('')
}
