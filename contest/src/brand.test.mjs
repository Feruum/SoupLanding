import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

test('the browser favicon uses the same brand mark as the site header', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(
    html,
    /<link\b[^>]*\brel="icon"[^>]*\bhref="\.\/brand\/mark\.svg"/,
  )
})
