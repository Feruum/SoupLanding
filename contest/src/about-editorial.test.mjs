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

test('the mission wave exposes individual glyphs without changing the original artwork', async () => {
  const { createHash } = await import('node:crypto')
  const { asciiGlyphs, asciiGlyphPath } = await import('./about-editorial.ts')
  const originals = {
    mission: '8dd27fa068fce6d3b572a6a4b73c6ce997f26bb23214b1fc54905f1182445cce',
    ground: '16f43c4904cde1e5a7341154bdf1d5150ff87ff8ac618fd1b2824bfb82087eb8',
    join: 'c32cbb0f2d7e962f043a85892539d845cc17fc46ff4279b2dff67e88ad8c30c8',
  }
  for (const kind of Object.keys(originals)) {
    const glyphs = asciiGlyphs(kind)
    assert.ok(glyphs.length > 50 && glyphs.length < 1200)
    assert.equal(
      new Set(glyphs.map(({ x, y }) => `${x},${y}`)).size,
      glyphs.length,
    )
    const path = glyphs.map((glyph) => asciiGlyphPath(glyph)).join('')
    assert.equal(path, asciiArtwork(kind))
    assert.equal(
      createHash('sha256').update(path).digest('hex'),
      originals[kind],
    )
    for (const glyph of glyphs) {
      const moved = asciiGlyphPath(glyph, glyph.x + 12, glyph.y - 7)
      assert.notEqual(moved, asciiGlyphPath(glyph))
      assert.equal(
        moved.match(/M/g).length,
        asciiGlyphPath(glyph).match(/M/g).length,
      )
    }
  }
})
