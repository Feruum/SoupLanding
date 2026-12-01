export type VoxelKind = 'layers'
type Material = 'base' | 'deep' | 'accent' | 'bright' | 'neutral'
type Vec3 = [number, number, number]
export type Voxel = {
  x: number
  y: number
  z: number
  material: Material
  part?: string
  group?: string
}
export type Offsets = Record<string, Vec3>

const layers = Array.from({ length: 5 }, (_, index) => ({
  id: 'layer-' + index,
  label: 'Layer ' + String(index + 1).padStart(2, '0'),
}))
export const moduleDefinitions = { layers }
export const defaultMemoryCamera = { yaw: 0.54, pitch: 0.62 }
// Offset the reusable tray along the ground plane so both memory domains are
// distinct, horizontally aligned objects in the opening camera angle.
const vramSlot = { x: 15, y: -9, z: 1 }

/** Conceptual memory residency, not a hardware model or a measured layer count.
 * Each slab represents one set of frozen weights. The tray is a reusable VRAM slot,
 * sized to hold the very same slab selected from RAM. No other geometry is needed.
 */
export function createVoxelModel(_kind: VoxelKind, step: number): Voxel[] {
  const voxels: Voxel[] = []
  const put = (
    x: number,
    y: number,
    z: number,
    material: Material,
    part: string,
  ) => voxels.push({ x, y, z, material, part, group: part })
  for (const [index, layer] of layers.entries()) {
    for (let x = 0; x < 8; x++)
      for (let y = 0; y < 8; y++)
        put(
          x,
          y,
          index * 3 + 1,
          index === step ? 'accent' : 'neutral',
          layer.id,
        )
  }
  // The 8×8 interior remains empty until a layer is selected.
  for (let x = vramSlot.x - 1; x <= vramSlot.x + 8; x++)
    for (let y = vramSlot.y - 1; y <= vramSlot.y + 8; y++) {
      put(x, y, 0, 'deep', 'gpu')
      if (
        x === vramSlot.x - 1 ||
        x === vramSlot.x + 8 ||
        y === vramSlot.y - 1 ||
        y === vramSlot.y + 8
      )
        put(x, y, vramSlot.z, 'base', 'gpu')
    }
  return voxels
}

export function openingOffsets(
  _kind: VoxelKind,
  part: string | null,
  _step: number,
): Offsets {
  const index = layers.findIndex((layer) => layer.id === part)
  return index < 0 || !part
    ? {}
    : { [part]: [vramSlot.x, vramSlot.y, -index * 3] }
}

const lerp = (a: number, b: number, p: number) => a + (b - a) * p
const clamp = (value: number) => Math.max(0, Math.min(1, value))
const ease = (value: number) => 1 - (1 - clamp(value)) ** 3
const zero: Vec3 = [0, 0, 0]

/** Move out of the RAM stack horizontally before lowering into VRAM.
 * Returning a layer reverses that path. When the selection changes, return
 * the previous weights before placing the next layer in the reusable slot.
 * Start from the actual in-flight coordinates so switching is interruptible.
 */
export function interpolateOffsets(
  from: Offsets,
  to: Offsets,
  progress: number,
): Offsets {
  const returning = Object.keys(from).filter(
    (key) => !to[key] && from[key].some(Boolean),
  )
  const opening = Object.keys(to)
  const replacing = returning.length > 0 && opening.length > 0
  const movement = (a: Vec3, b: Vec3, p: number): Vec3 => {
    const outward = b[0] >= a[0]
    const horizontal = ease(outward ? p * 2 : p * 2 - 1)
    const vertical = ease(outward ? p * 2 - 1 : p * 2)
    return [
      lerp(a[0], b[0], horizontal),
      lerp(a[1], b[1], horizontal),
      lerp(a[2], b[2], vertical),
    ]
  }
  return Object.fromEntries(
    [...new Set([...Object.keys(from), ...opening])].map((key) => {
      const a = from[key] ?? zero,
        b = to[key] ?? zero
      const p = replacing
        ? to[key]
          ? clamp(progress * 2 - 1)
          : clamp(progress * 2)
        : progress
      return [key, movement(a, b, p)]
    }),
  )
}
const directions: {
  normal: Vec3
  corners: Vec3[]
  light: 'top' | 'front' | 'side'
}[] = [
  {
    normal: [1, 0, 0],
    corners: [
      [1, 0, 0],
      [1, 1, 0],
      [1, 1, 1],
      [1, 0, 1],
    ],
    light: 'side',
  },
  {
    normal: [-1, 0, 0],
    corners: [
      [0, 0, 0],
      [0, 0, 1],
      [0, 1, 1],
      [0, 1, 0],
    ],
    light: 'side',
  },
  {
    normal: [0, 1, 0],
    corners: [
      [0, 1, 0],
      [0, 1, 1],
      [1, 1, 1],
      [1, 1, 0],
    ],
    light: 'front',
  },
  {
    normal: [0, -1, 0],
    corners: [
      [0, 0, 0],
      [1, 0, 0],
      [1, 0, 1],
      [0, 0, 1],
    ],
    light: 'front',
  },
  {
    normal: [0, 0, 1],
    corners: [
      [0, 0, 1],
      [1, 0, 1],
      [1, 1, 1],
      [0, 1, 1],
    ],
    light: 'top',
  },
  {
    normal: [0, 0, -1],
    corners: [
      [0, 0, 0],
      [0, 1, 0],
      [1, 1, 0],
      [1, 0, 0],
    ],
    light: 'side',
  },
]
type SurfaceFace = {
  key: string
  normal: Vec3
  corners: Vec3[]
  light: 'top' | 'front' | 'side'
  material: Material
  part?: string
  group?: string
}
export function voxelSurface(voxels: readonly Voxel[]): SurfaceFace[] {
  const occupied = new Map(voxels.map((v) => [[v.x, v.y, v.z].join(','), v]))
  return voxels.flatMap((v) =>
    directions.flatMap(({ normal, corners, light }, i) => {
      const neighbor = occupied.get(
        [v.x + normal[0], v.y + normal[1], v.z + normal[2]].join(','),
      )
      if (neighbor && neighbor.group === v.group) return []
      return [
        {
          key: [v.x, v.y, v.z, i].join(','),
          normal,
          light,
          material: v.material,
          part: v.part,
          group: v.group,
          corners: corners.map(([x, y, z]): Vec3 => [
            x + v.x,
            y + v.y,
            z + v.z,
          ]),
        },
      ]
    }),
  )
}
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** A real orthographic projection of exposed 3D cube faces, sorted back to front. */
export function projectVoxelSurface(
  voxels: readonly Voxel[],
  faces: readonly SurfaceFace[],
  yaw: number,
  pitch: number,
  offsets: Offsets = {},
) {
  const offsetFor = (group?: string): Vec3 =>
    (group && offsets[group]) || [0, 0, 0]
  const bounds = ([0, 1, 2] as const).map((i) => {
    const vals = voxels.map((v) => [v.x, v.y, v.z][i])
    return [Math.min(...vals), Math.max(...vals) + 1]
  })
  const center = bounds.map(([a, b]) => (a + b) / 2) as Vec3
  const scale = 455 / Math.max(1, Math.hypot(...bounds.map(([a, b]) => b - a)))
  const right: Vec3 = [Math.cos(yaw), -Math.sin(yaw), 0]
  const up: Vec3 = [
    -Math.sin(pitch) * Math.sin(yaw),
    -Math.sin(pitch) * Math.cos(yaw),
    Math.cos(pitch),
  ]
  const eye: Vec3 = [
    Math.cos(pitch) * Math.sin(yaw),
    Math.cos(pitch) * Math.cos(yaw),
    Math.sin(pitch),
  ]
  return faces
    .filter((f) => dot(f.normal, eye) > 0.001)
    .map((f) => {
      const points = f.corners.map(
        (p) => p.map((v, i) => v + offsetFor(f.group)[i] - center[i]) as Vec3,
      )
      return {
        key: f.key,
        material: f.material,
        part: f.part,
        group: f.group,
        light: f.light,
        depth: points.reduce((sum, p) => sum + dot(p, eye), 0) / 4,
        points: points
          .map(
            (p) =>
              `${(320 + dot(p, right) * scale).toFixed(2)},${(235 - dot(p, up) * scale).toFixed(2)}`,
          )
          .join(' '),
      }
    })
    .sort((a, b) => a.depth - b.depth)
}

/** Captions follow both memory domains rather than floating above individual slabs.
 * A transfer arrow is drawn only where the projected domains have clear space. */
export function memoryAnnotations(
  faces: ReturnType<typeof projectVoxelSurface>,
  activePart: string | null,
) {
  const domains = [
    {
      id: 'ram',
      label: 'CPU / RAM',
      match: (part?: string) => !!part && part !== 'gpu' && part !== activePart,
    },
    {
      id: 'gpu',
      label: 'GPU / VRAM',
      match: (part?: string) => part === 'gpu',
    },
  ].flatMap((domain) => {
    const points = faces
      .filter((face) => domain.match(face.part))
      .flatMap((face) =>
        face.points.split(' ').map((point) => point.split(',').map(Number)),
      )
    if (!points.length) return []
    const left = Math.min(...points.map((point) => point[0]))
    const right = Math.max(...points.map((point) => point[0]))
    const top = Math.min(...points.map((point) => point[1]))
    const bottom = Math.max(...points.map((point) => point[1]))
    return [
      {
        id: domain.id,
        label: domain.label,
        left,
        right,
        top,
        bottom,
        x: (left + right) / 2,
      },
    ]
  })
  const y = Math.min(
    490,
    Math.max(
      ...faces.flatMap((face) =>
        face.points.split(' ').map((point) => Number(point.split(',')[1])),
      ),
      0,
    ) + 28,
  )
  const labels = domains.map((domain) => ({
    id: domain.id,
    label: domain.label,
    x: Math.max(72, Math.min(568, domain.x)),
    y,
  }))
  const [ram, gpu] = domains
  if (!ram || !gpu) return { labels, arrow: undefined }
  if (Math.abs(labels[0].x - labels[1].x) < 150) {
    const middle = Math.max(147, Math.min(493, (labels[0].x + labels[1].x) / 2))
    const direction = labels[0].x <= labels[1].x ? 1 : -1
    labels[0].x = middle - 75 * direction
    labels[1].x = middle + 75 * direction
  }
  const direction = gpu.x >= ram.x ? 1 : -1
  const startX = direction === 1 ? ram.right + 8 : ram.left - 8
  const endX = direction === 1 ? gpu.left - 8 : gpu.right + 8
  const top = Math.max(ram.top, gpu.top)
  const bottom = Math.min(ram.bottom, gpu.bottom)
  const arrow =
    (endX - startX) * direction > 24 && bottom - top > 16
      ? { startX, endX, y: (top + bottom) / 2, direction }
      : undefined
  return { labels, arrow }
}
