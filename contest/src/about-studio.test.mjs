import test from 'node:test'
import assert from 'node:assert/strict'
import { appendTrail, soupLetters, toggleExpanded } from './about-studio.ts'
import { SOUP_GLYPH } from '../../src/soup/glyphs.ts'

test('the motion artwork uses the exact original Soup letter silhouettes', () => {
  assert.equal(soupLetters.length, 4)
  for (let y = 0; y < 18; y++) {
    assert.equal(
      soupLetters.map((rows) => rows[y]).join('0000'),
      SOUP_GLYPH.rows[y],
    )
  }
})
test('cursor trail is distance-gated and bounded', () => {
  let trail = appendTrail([], { id: 0, x: 100, y: 100 })
  assert.equal(appendTrail(trail, { id: 1, x: 110, y: 110 }), trail)
  for (let i = 1; i < 30; i++)
    trail = appendTrail(trail, { id: i, x: 100 + i * 60, y: 100 })
  assert.equal(trail.length, 7)
  assert.equal(trail.at(-1).id, 29)
})
test('card selection expands and collapses the same tile', () => {
  assert.equal(toggleExpanded(null, 2), 2)
  assert.equal(toggleExpanded(2, 2), null)
  assert.equal(toggleExpanded(2, 3), 3)
})
