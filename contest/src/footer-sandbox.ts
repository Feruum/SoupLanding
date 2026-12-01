import { SOUP_GLYPH } from '../../src/soup/glyphs.ts'

export const SIZE = 64
export const HEIGHT = 24
export const BLOCK = {
  air: 0,
  terrain: 1,
  soil: 2,
  stone: 3,
  cli: 4,
  stream: 5,
  wall: 6,
  zero: 7,
  stem: 8,
  canopy: 9,
  bedrock: 10,
  felt: 11,
  ornament: 12,
  snow: 13,
} as const
export type Block = (typeof BLOCK)[keyof typeof BLOCK]
export type Vec3 = [number, number, number]
export type World = { blocks: Uint8Array; edits: Map<number, Block> }
export type Inventory = number[]
export type Player = {
  position: Vec3
  yaw: number
  pitch: number
  vy: number
  grounded: boolean
  flying: boolean
}
export type Movement = {
  forward: number
  strafe: number
  jump: boolean
  run: boolean
}
export const indexOf = (x: number, y: number, z: number) =>
  (y * SIZE + z) * SIZE + x
export const inside = (x: number, y: number, z: number) =>
  x >= 0 && x < SIZE && y >= 0 && y < HEIGHT && z >= 0 && z < SIZE
export function getBlock(world: World, x: number, y: number, z: number): Block {
  return inside(x, y, z) ? (world.blocks[indexOf(x, y, z)] as Block) : BLOCK.air
}
export function setBlock(
  world: World,
  x: number,
  y: number,
  z: number,
  block: Block,
  record = false,
) {
  if (!inside(x, y, z) || ![x, y, z].every(Number.isInteger)) return false
  const index = indexOf(x, y, z)
  world.blocks[index] = block
  if (record) world.edits.set(index, block)
  return true
}
export const hash = (x: number, y: number, z: number) =>
  ((Math.imul(x + 13, 73856093) ^
    Math.imul(y + 87, 19349663) ^
    Math.imul(z + 37, 83492791)) >>>
    0) /
  4294967296
export function terrainHeight(x: number, z: number) {
  // A narrow, level path and the two yurt camps open into rolling steppe.
  if (
    (x >= 13 && x <= 50 && z >= 22 && z <= 26) ||
    (x >= 28 && x <= 36 && z >= 26 && z <= 54) ||
    (Math.abs(x - 16) <= 6 && Math.abs(z - 35) <= 6) ||
    (Math.abs(x - 48) <= 5 && Math.abs(z - 35) <= 5)
  )
    return 4
  const rolling =
    5 +
    Math.sin(x * 0.17) * 1.55 +
    Math.cos(z * 0.21) * 1.35 +
    Math.sin((x + z) * 0.13) * 0.8
  const ridge =
    z < 16
      ? (1 - z / 16) *
        (6 + 5 * Math.max(0, Math.sin(x * 0.24)) + 3 * Math.cos(x * 0.13) ** 2)
      : 0
  return Math.max(3, Math.min(19, Math.round(rolling + ridge)))
}

function buildYurt(world: World, cx: number, cz: number, radius: number) {
  // Felt walls, an ornamental turquoise belt and a stepped dome. The
  // opening faces the path, with a completely walkable interior.
  for (let dz = -radius; dz <= radius; dz++)
    for (let dx = -radius; dx <= radius; dx++) {
      const distance = Math.hypot(dx, dz)
      if (distance > radius + 0.1) continue
      setBlock(world, cx + dx, 3, cz + dz, BLOCK.soil)
      if (distance >= radius - 1) {
        const doorway = dz > radius - 1.1 && Math.abs(dx) <= 1
        for (let y = 4; y <= 6; y++) {
          if (doorway && y < 6) {
            setBlock(world, cx + dx, y, cz + dz, BLOCK.air)
            continue
          }
          setBlock(
            world,
            cx + dx,
            y,
            cz + dz,
            y === 5 ? BLOCK.ornament : BLOCK.felt,
          )
        }
      }
    }
  for (let step = 0; step < radius; step++) {
    const r = radius - step
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++)
        if (Math.hypot(dx, dz) <= r + 0.15)
          setBlock(
            world,
            cx + dx,
            7 + step,
            cz + dz,
            step === radius - 1 ? BLOCK.ornament : BLOCK.felt,
          )
  }
  setBlock(world, cx, 7 + radius, cz, BLOCK.wall)
}
export function createWorld(): World {
  const world: World = {
    blocks: new Uint8Array(SIZE * SIZE * HEIGHT),
    edits: new Map(),
  }
  for (let z = 0; z < SIZE; z++)
    for (let x = 0; x < SIZE; x++) {
      const h = terrainHeight(x, z)
      for (let y = 0; y < h; y++)
        setBlock(
          world,
          x,
          y,
          z,
          y === 0
            ? BLOCK.bedrock
            : y === h - 1
              ? h >= 14
                ? BLOCK.snow
                : h >= 11
                  ? BLOCK.stone
                  : BLOCK.terrain
              : y >= h - 3
                ? BLOCK.soil
                : BLOCK.stone,
        )
      if (z >= 26 && z <= 54 && x >= 30 && x <= 34)
        setBlock(
          world,
          x,
          h - 1,
          z,
          x === 30 || x === 34 ? BLOCK.stone : BLOCK.soil,
        )
      if (
        (x < 7 || x > 56 || z < 13 || z > 57) &&
        hash(x, 0, z) > 0.986 &&
        x > 2 &&
        x < SIZE - 3 &&
        z > 2 &&
        z < SIZE - 3
      ) {
        const tall = 3 + Math.floor(hash(x, 1, z) * 3)
        for (let y = h; y < h + tall; y++) setBlock(world, x, y, z, BLOCK.stem)
        for (let dy = -1; dy <= 1; dy++)
          for (let dz = -2; dz <= 2; dz++)
            for (let dx = -2; dx <= 2; dx++) {
              if (Math.abs(dx) + Math.abs(dz) + Math.abs(dy) > 3) continue
              if (!getBlock(world, x + dx, h + tall + dy, z + dz))
                setBlock(world, x + dx, h + tall + dy, z + dz, BLOCK.canopy)
            }
      }
      if ((x < 7 || x > 56 || z < 13) && hash(x, 2, z) > 0.973)
        setBlock(
          world,
          x,
          h,
          z,
          [BLOCK.cli, BLOCK.stream, BLOCK.wall, BLOCK.zero][
            Math.floor(hash(x, 3, z) * 4)
          ],
        )
    }
  const inks = [BLOCK.cli, BLOCK.stream, BLOCK.wall, BLOCK.zero]
  for (let row = 0; row < SOUP_GLYPH.height; row += 2)
    for (let column = 0; column < SOUP_GLYPH.width; column += 2) {
      if (SOUP_GLYPH.rows[row][column] === '1')
        setBlock(
          world,
          15 + column / 2,
          4 + (SOUP_GLYPH.height - row) / 2 - 1,
          24,
          inks[Math.min(3, Math.floor(column / 18))],
        )
    }
  // A low copper platform and small product markers frame the landmark.
  for (let x = 13; x <= 50; x++)
    for (let z = 23; z <= 25; z++) setBlock(world, x, 3, z, BLOCK.stone)
  buildYurt(world, 16, 35, 4)
  buildYurt(world, 48, 35, 3)
  for (const [i, x] of [23, 27, 37, 41].entries()) {
    const z = 36,
      h = terrainHeight(x, z)
    setBlock(world, x, h, z, BLOCK.stone)
    setBlock(world, x, h + 1, z, inks[i])
  }
  // Ornamental totems lead to the open steppe beyond the landmark.
  for (const x of [12, 51]) {
    const h = terrainHeight(x, 31)
    for (let y = h; y < h + 4; y++)
      setBlock(world, x, y, 31, y === h + 3 ? BLOCK.wall : BLOCK.ornament)
  }
  return world
}
export const spawnPlayer = (): Vec3 => [32.5, 4.02, 53.5]
export const createPlayer = (): Player => ({
  position: spawnPlayer(),
  yaw: 0,
  pitch: 0.045,
  vy: 0,
  grounded: true,
  flying: false,
})
export const createInventory = (): Inventory => [
  0, 64, 64, 64, 48, 48, 48, 48, 32, 32, 0, 48, 48, 48,
]
export function collides(world: World, [x, y, z]: Vec3) {
  const r = 0.29,
    h = 1.78,
    eps = 0.001
  if (x - r < 0 || x + r >= SIZE || z - r < 0 || z + r >= SIZE || y < 0)
    return true
  for (let iy = Math.floor(y + eps); iy <= Math.floor(y + h - eps); iy++)
    for (let iz = Math.floor(z - r + eps); iz <= Math.floor(z + r - eps); iz++)
      for (
        let ix = Math.floor(x - r + eps);
        ix <= Math.floor(x + r - eps);
        ix++
      )
        if (getBlock(world, ix, iy, iz)) return true
  return false
}
export function movePlayer(
  world: World,
  player: Player,
  input: Movement,
  dt: number,
) {
  const delta = Math.min(0.035, Math.max(0, dt))
  const length = Math.max(1, Math.hypot(input.forward, input.strafe)),
    speed = player.flying ? 8 : input.run ? 7.2 : 4.5
  const sin = Math.sin(player.yaw),
    cos = Math.cos(player.yaw)
  const dx =
    ((sin * input.forward + cos * input.strafe) * speed * delta) / length
  const dz =
    ((-cos * input.forward + sin * input.strafe) * speed * delta) / length
  if (player.flying) player.vy = (Number(input.jump) - Number(input.run)) * 6
  else if (input.jump && player.grounded) {
    player.vy = 7.3
    player.grounded = false
  }
  if (!player.flying) player.vy = Math.max(-17, player.vy - 20 * delta)
  const dy = player.vy * delta
  const next = [...player.position] as Vec3
  next[0] += dx
  if (collides(world, next)) next[0] = player.position[0]
  next[2] += dz
  if (collides(world, next)) next[2] = player.position[2]
  next[1] += dy
  if (collides(world, next)) {
    next[1] = player.position[1]
    player.grounded = dy < 0
    player.vy = 0
  } else player.grounded = false
  player.position = next
  if (player.flying && next[1] > HEIGHT + 8) player.position[1] = HEIGHT + 8
  else if (next[1] < 0.1 || next[1] > HEIGHT + 12) {
    player.position = spawnPlayer()
    player.vy = 0
  }
}
export function lookDirection(yaw: number, pitch: number): Vec3 {
  return [
    Math.sin(yaw) * Math.cos(pitch),
    Math.sin(pitch),
    -Math.cos(yaw) * Math.cos(pitch),
  ]
}
export const cameraEye = (player: Player): Vec3 => [
  player.position[0],
  player.position[1] + 1.61,
  player.position[2],
]
export type RayHit = { block: Vec3; adjacent: Vec3; material: Block }
/** Grid traversal, so mining selects a real visible cube rather than a screen-space approximation. */
export function raycast(
  world: World,
  origin: Vec3,
  direction: Vec3,
  maxDistance = 7,
): RayHit | null {
  const cell = origin.map(Math.floor) as Vec3
  const step = direction.map((v) => (v >= 0 ? 1 : -1))
  const delta = direction.map((v) => (v === 0 ? Infinity : Math.abs(1 / v)))
  const dist = direction.map((v, i) =>
    v === 0
      ? Infinity
      : ((step[i] > 0 ? cell[i] + 1 : cell[i]) - origin[i]) / v,
  )
  let traveled = 0,
    previous = [...cell] as Vec3
  while (traveled <= maxDistance) {
    const material = getBlock(world, ...cell)
    if (material) return { block: [...cell], adjacent: previous, material }
    previous = [...cell]
    let axis = 0
    if (dist[1] < dist[axis]) axis = 1
    if (dist[2] < dist[axis]) axis = 2
    traveled = dist[axis]
    cell[axis] += step[axis]
    dist[axis] += delta[axis]
  }
  return null
}
export function mine(world: World, pos: Vec3, bag: Inventory) {
  const block = getBlock(world, ...pos)
  if (!block || block === BLOCK.bedrock) return false
  setBlock(world, ...pos, BLOCK.air, true)
  bag[block] = (bag[block] ?? 0) + 1
  return true
}
export function place(
  world: World,
  pos: Vec3,
  block: Block,
  bag: Inventory,
  player: Vec3,
) {
  if (
    !inside(...pos) ||
    getBlock(world, ...pos) ||
    block === BLOCK.air ||
    block === BLOCK.bedrock ||
    !bag[block]
  )
    return false
  setBlock(world, ...pos, block)
  if (collides(world, player)) {
    setBlock(world, ...pos, BLOCK.air)
    return false
  }
  world.edits.set(indexOf(...pos), block)
  bag[block]--
  return true
}
