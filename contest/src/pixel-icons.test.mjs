import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

// Immutable paths from dc12b61, before horizontal-run compaction.
// Keeping the baseline outside production code avoids runtime parsing or bytes.
const original = JSON.parse(
  readFileSync(
    new URL('../fixtures/pixel-icons-original.json', import.meta.url),
    'utf8',
  ),
)
const iconSource = readFileSync(
  new URL('../../src/soup/PixelIcon.tsx', import.meta.url),
  'utf8',
)

function rasterize(path) {
  const rectangles = [...path.matchAll(/M(\d+) (\d+)h(\d+)v1h-(\d+)z/g)]
  assert.equal(rectangles.map(([segment]) => segment).join(''), path)
  const rows = Array.from({ length: 16 }, () => 0)
  for (const [, rawX, rawY, rawWidth, rawClose] of rectangles) {
    const [x, y, width, close] = [rawX, rawY, rawWidth, rawClose].map(Number)
    assert.equal(width, close)
    assert.ok(y < 16 && x + width <= 16 && width > 0)
    for (let column = x; column < x + width; column += 1) {
      // Every source rectangle occupies disjoint whole pixels.
      assert.equal(rows[y] & (1 << column), 0)
      rows[y] |= 1 << column
    }
  }
  return rows
}

test('social glyphs use shorter horizontal runs with exactly the original pixels', () => {
  let oldBytes = 0
  let newBytes = 0
  for (const [name, source] of Object.entries(original)) {
    const current = iconSource.match(
      new RegExp(`\\b${name}:\\s*'([^']+)'`),
    )?.[1]
    assert.ok(current, `Missing glyph ${name}`)
    assert.deepEqual(
      rasterize(current),
      rasterize(source),
      `${name} pixel geometry`,
    )
    oldBytes += Buffer.byteLength(source)
    newBytes += Buffer.byteLength(current)
  }
  assert.ok(
    newBytes < oldBytes,
    'Adjacent unit cells should be stored as longer runs',
  )
})
