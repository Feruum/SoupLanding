import { readFileSync, readdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const copy = read('./locale-copy.json')
const originals = new URL('../../src/soup/messages/', import.meta.url)

test('all 52 interface languages preserve UI labels without substituting supplied project facts', () => {
  const codes = readdirSync(originals)
    .filter((file) => file.endsWith('.json'))
    .map((file) => file.slice(0, -5))
    .sort()
  assert.deepEqual(Object.keys(copy).sort(), codes)
  assert.equal(codes.length, 52)
  for (const code of codes) {
    const original = read(`../../src/soup/messages/${code}.json`)
    for (const key of [
      'scroll',
      'navStart',
      'copy',
      'copied',
      'copyFailed',
      'language',
    ]) {
      assert.equal(copy[code][key], original[key], `${code}: ${key}`)
    }
    for (const key of [
      'heroTitle',
      'heroDescription',
      'heroAction',
      'heroSecondary',
      'heroNote',
      'madeIn',
    ]) {
      assert.equal(
        Object.hasOwn(copy[code], key),
        false,
        `${code}: old campaign ${key}`,
      )
    }
    for (const key of [
      'projects',
      'allProjects',
      'contact',
      'company',
      'about',
      'themeToggle',
      'searchProjects',
    ])
      assert.ok(copy[code][key].trim(), `${code}: ${key}`)
  }
})
