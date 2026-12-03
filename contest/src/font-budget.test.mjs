import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shouldLoadCatalogueFonts } from './font-budget.ts'

test('strict mode reserves at least 300 KB for the application and local fonts', () => {
  assert.equal(shouldLoadCatalogueFonts(false, 0), true)
  assert.equal(shouldLoadCatalogueFonts(false, 1_200_000), true)
  assert.equal(shouldLoadCatalogueFonts(false, 1_200_001), false)
  assert.equal(shouldLoadCatalogueFonts(false, 1_348_659), false)
  assert.equal(shouldLoadCatalogueFonts(true, 1_348_659), true)
})
