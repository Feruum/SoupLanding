import test from 'node:test'
import assert from 'node:assert/strict'
import { SOUP_GLYPH } from '../../src/soup/glyphs.ts'
import {
  createWorld,
  getBlock,
  setBlock,
  raycast,
  collides,
  createPlayer,
  movePlayer,
  mine,
  place,
  BLOCK,
  createInventory,
  spawnPlayer,
} from './footer-sandbox.ts'

test('world is deterministic and contains the original Soup voxel landmark', () => {
  const a = createWorld(),
    b = createWorld()
  assert.deepEqual(a.blocks, b.blocks)
  for (let row = 0; row < SOUP_GLYPH.height; row += 2)
    for (let column = 0; column < SOUP_GLYPH.width; column += 2) {
      const block = getBlock(
        a,
        15 + column / 2,
        4 + (SOUP_GLYPH.height - row) / 2 - 1,
        24,
      )
      assert.equal(block !== BLOCK.air, SOUP_GLYPH.rows[row][column] === '1')
    }
  assert.equal(collides(a, spawnPlayer()), false)
})
test('raycast identifies the exact struck voxel and adjacent empty cell', () => {
  const world = createWorld()
  world.blocks.fill(0)
  setBlock(world, 4, 4, 3, BLOCK.cli)
  const hit = raycast(world, [4.5, 4.5, 7.5], [0, 0, -1], 8)
  assert.deepEqual(hit.block, [4, 4, 3])
  assert.deepEqual(hit.adjacent, [4, 4, 4])
})
test('mining, placing and inventory respect the world and player collision', () => {
  const world = createWorld()
  const bag = createInventory()
  const player = createPlayer()
  setBlock(world, 12, 8, 12, BLOCK.cli)
  const old = bag[BLOCK.cli]
  assert.equal(mine(world, [12, 8, 12], bag), true)
  assert.equal(getBlock(world, 12, 8, 12), BLOCK.air)
  assert.equal(bag[BLOCK.cli], old + 1)
  assert.equal(place(world, [12, 8, 12], BLOCK.cli, bag, player.position), true)
  assert.equal(bag[BLOCK.cli], old)
  assert.equal(
    place(
      world,
      player.position.map(Math.floor),
      BLOCK.cli,
      bag,
      player.position,
    ),
    false,
  )
  assert.equal(mine(world, [12, 0, 12], bag), false)
})
test('player can walk, jump, and cannot move through solid cubes', () => {
  const world = createWorld()
  const player = createPlayer()
  const z = player.position[2]
  for (let i = 0; i < 20; i++)
    movePlayer(
      world,
      player,
      { forward: 1, strafe: 0, jump: false, run: false },
      1 / 60,
    )
  assert.ok(player.position[2] < z - 0.5)
  const y = player.position[1]
  movePlayer(
    world,
    player,
    { forward: 0, strafe: 0, jump: true, run: false },
    1 / 60,
  )
  for (let i = 0; i < 8; i++)
    movePlayer(
      world,
      player,
      { forward: 0, strafe: 0, jump: false, run: false },
      1 / 60,
    )
  assert.ok(player.position[1] > y + 0.5)
  const blocked = createPlayer()
  const [px, py, pz] = blocked.position.map(Math.floor)
  setBlock(world, px, py, pz - 1, BLOCK.cli)
  setBlock(world, px, py + 1, pz - 1, BLOCK.cli)
  for (let i = 0; i < 40; i++)
    movePlayer(
      world,
      blocked,
      { forward: 1, strafe: 0, jump: false, run: false },
      1 / 60,
    )
  assert.ok(blocked.position[2] >= pz + 0.28)
})

test('steppe world contains locally built yurts, ornament blocks and mountain snow', () => {
  const world = createWorld()
  assert.ok(world.blocks.includes(BLOCK.felt))
  assert.ok(world.blocks.includes(BLOCK.ornament))
  assert.ok(world.blocks.includes(BLOCK.snow))
  assert.equal(
    getBlock(world, 16, 5, 39),
    BLOCK.air,
    'the yurt doorway is walkable',
  )
})

test('creative flight can ascend and descend without gravity', () => {
  const world = createWorld(),
    player = createPlayer()
  player.flying = true
  const start = player.position[1]
  for (let i = 0; i < 30; i++)
    movePlayer(
      world,
      player,
      { forward: 0, strafe: 0, jump: true, run: false },
      1 / 60,
    )
  assert.ok(player.position[1] > start + 1.5)
  for (let i = 0; i < 30; i++)
    movePlayer(
      world,
      player,
      { forward: 0, strafe: 0, jump: false, run: true },
      1 / 60,
    )
  assert.ok(Math.abs(player.position[1] - start) < 0.2)
})
