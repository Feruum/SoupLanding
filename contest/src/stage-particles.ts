/** The original pixel tapestry, divided spatially so only nearby pixels move. */
export const stageWidth = 1600
export const stageHeight = 620
const cell = 7
const tile = 200

type StagePixel = { x: number; y: number; level: number }
type StagePixelGroup = {
  id: string
  level: number
  points: StagePixel[]
  restPath: string
}
export function stagePixelPath(point: StagePixel, x = point.x, y = point.y) {
  return `M${x} ${y}h${cell - 1}v${cell - 1}h-${cell - 1}z`
}
const groups = new Map<string, StagePixelGroup>()
for (let y = 0; y < stageHeight; y += cell) {
  for (let x = 0; x < stageWidth; x += cell) {
    const px = x / stageWidth
    const py = y / stageHeight
    const edge = Math.abs(px - 0.5) * 2
    const angle = Math.atan2(px - 0.5, py + 0.34)
    const sweep = Math.cos(angle * 22 + Math.sin(py * 3) * 0.38)
    let hash = Math.imul(x + 17, 0x9e3779b1) ^ Math.imul(y + 31, 0x85ebca77)
    hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d)
    const grain = ((hash ^ (hash >>> 15)) >>> 0) / 4294967296
    const ray = Math.max(0, sweep) ** 3
    const density = 0.06 + edge * 0.08 + ray * 0.6
    if (grain > density) continue
    const level = ray > 0.73 && grain < 0.35 ? 2 : ray > 0.22 ? 1 : 0
    const key = `${level}-${Math.floor(x / tile)}-${Math.floor(y / tile)}`
    let group = groups.get(key)
    if (!group) {
      group = { id: key, level, points: [], restPath: '' }
      groups.set(key, group)
    }
    const point = { x, y, level }
    group.points.push(point)
    group.restPath += stagePixelPath(point)
  }
}
export const stagePixelGroups = [...groups.values()].sort(
  (a, b) => a.level - b.level,
)
