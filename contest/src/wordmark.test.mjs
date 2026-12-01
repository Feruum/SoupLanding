import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pixelWordmark, fieldGlyph } from './wordmark.ts'
import { SOUP_GLYPH } from '../../src/soup/glyphs.ts'

test('pixel lettering is generated from the provided name, not the original logo', () => {
  const first = pixelWordmark('Soup')
  const second = pixelWordmark('Acme')
  assert.ok(first.path.length > 0)
  assert.equal(first.width, 29)
  assert.notEqual(first.path, second.path)
  assert.equal(pixelWordmark('ACME').path, second.path)
})

test('long or unsupported script names keep the normal readable text treatment', () => {
  assert.equal(pixelWordmark('Қазақша'), undefined)
  assert.equal(pixelWordmark('An extremely long company name'), undefined)
})

test('the actual original four-letter pixel artwork is preserved', () => {
  assert.deepEqual(fieldGlyph('Soup'), SOUP_GLYPH)
  assert.notDeepEqual(fieldGlyph('Acme'), SOUP_GLYPH)
})
