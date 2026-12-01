/**
 * A deterministic pixel tapestry. The stepped rays follow a shared origin
 * rather than using a photograph or a borrowed product background.
 */
const cell = 7
const width = 1600
const height = 620
const palettes = ['', '', '']

for (let y = 0; y < height; y += cell) {
  for (let x = 0; x < width; x += cell) {
    const px = x / width
    const py = y / height
    const edge = Math.abs(px - 0.5) * 2
    // Rays diverge from a shared origin above the surface; the grain gives
    // each ray a pixelated edge without repetitive rows or giant squares.
    const angle = Math.atan2(px - 0.5, py + 0.34)
    const sweep = Math.cos(angle * 22 + Math.sin(py * 3) * 0.38)
    let hash = Math.imul(x + 17, 0x9e3779b1) ^ Math.imul(y + 31, 0x85ebca77)
    hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d)
    const grain = ((hash ^ (hash >>> 15)) >>> 0) / 4294967296
    const ray = Math.max(0, sweep) ** 3
    const density = 0.06 + edge * 0.08 + ray * 0.6
    if (grain > density) continue
    const level = ray > 0.73 && grain < 0.35 ? 2 : ray > 0.22 ? 1 : 0
    palettes[level] += `M${x} ${y}h${cell - 1}v${cell - 1}h-${cell - 1}z`
  }
}

export function ProductStageArtwork() {
  return (
    <div className="product-stage-art" aria-hidden="true">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="xMidYMid slice"
        shapeRendering="crispEdges"
      >
        <path className="product-stage-pixels is-faint" d={palettes[0]} />
        <path className="product-stage-pixels is-mid" d={palettes[1]} />
        <path className="product-stage-pixels is-bright" d={palettes[2]} />
      </svg>
      <div className="product-stage-glow" />
    </div>
  )
}
