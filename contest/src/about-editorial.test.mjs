import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import {
  asciiArtwork,
  brandMarkLayers,
  brandSlash,
  logoTiles,
  logoTileSize,
} from './about-editorial.ts'

test('the kinetic mark is the original Soup logo, sliced without changing the artwork', () => {
  const original = readFileSync(
    new URL('../public/brand/mark.svg', import.meta.url),
    'utf8',
  )
  assert.ok(original.includes(`d="${brandSlash}"`))
  const sourceLayers = [
    ...original.matchAll(/<path fill="([^"]+)" d="([^"]+)"/g),
  ].map(([, fill, path]) => ({ fill, path }))
  assert.deepEqual(brandMarkLayers, sourceLayers)
  assert.equal(logoTileSize, 4)
  assert.equal(logoTiles.length, 25)
  const covered = new Set()
  for (const tile of logoTiles) {
    assert.ok(Number.isFinite(tile.dx) && Number.isFinite(tile.dy))
    assert.ok(tile.delay >= 0 && tile.delay <= 300)
    assert.ok(Math.abs(tile.dx) <= 62 && Math.abs(tile.dy) <= 48)
    for (let y = tile.y; y < tile.y + logoTileSize; y++)
      for (let x = tile.x; x < tile.x + logoTileSize; x++) {
        const key = `${x},${y}`
        assert.ok(!covered.has(key), 'tiles do not overlap when assembled')
        covered.add(key)
      }
  }
  assert.equal(covered.size, 400)
  assert.ok(logoTiles.some((tile) => tile.dx !== 0 && tile.dy !== 0))
  assert.ok(logoTiles.some((tile) => tile.delay > 0))
})

test('original ASCII fields are reproducible and have a bounded size', () => {
  for (const kind of ['mission', 'ground', 'join']) {
    const first = asciiArtwork(kind)
    assert.ok(first.length > 500 && first.length < 100000)
    assert.equal(first, asciiArtwork(kind))
  }
  assert.notEqual(asciiArtwork('mission'), asciiArtwork('ground'))
})
