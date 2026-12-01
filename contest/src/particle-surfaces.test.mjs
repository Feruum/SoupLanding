import assert from 'node:assert/strict'
import { test } from 'node:test'

test('ASCII ornament samples stay on the original symmetric qoshqar muyiz bitmap', async () => {
  const { ornamentGlyphs, ornamentGroups } =
    await import('../../src/soup/ornament/ascii-ornament.ts')
  const { OYU_ROWS } = await import('../../src/soup/ornament/bitmap.ts')
  assert.ok(ornamentGlyphs.length >= 160 && ornamentGlyphs.length < 400)
  const centers = new Set(ornamentGlyphs.map((g) => `${g.x},${g.y}`))
  for (const glyph of ornamentGlyphs) {
    const column = Math.floor(glyph.x / 4)
    const row = Math.floor(glyph.y / 4)
    assert.equal(OYU_ROWS[row][column], '1')
    assert.ok(centers.has(`${260 - glyph.x},${glyph.y}`))
  }
  assert.equal(ornamentGroups.length, 12)
  assert.ok(
    ornamentGroups.every(
      (group) => group.points.length === ornamentGlyphs.length,
    ),
  )
})

test('project pixel chunks preserve the original deterministic tapestry', async () => {
  const { stagePixelGroups, stagePixelPath } =
    await import('./stage-particles.ts')
  assert.ok(stagePixelGroups.length > 3 && stagePixelGroups.length <= 120)
  assert.ok(
    stagePixelGroups.every(
      (group) => group.points.length > 0 && group.points.length < 700,
    ),
  )
  const all = stagePixelGroups.flatMap((group) => group.points)
  assert.ok(all.length > 3000 && all.length < 10000)
  assert.equal(new Set(all.map(({ x, y }) => `${x},${y}`)).size, all.length)
  for (const group of stagePixelGroups) {
    assert.equal(
      group.restPath,
      group.points.map((p) => stagePixelPath(p)).join(''),
    )
  }
})
