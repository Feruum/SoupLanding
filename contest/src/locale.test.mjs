import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const read = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const copy = read('./locale-copy.json')

test('exactly four contest interface languages preserve supplied source labels', () => {
  const codes = ['ar', 'en', 'kk', 'zh-CN']
  assert.deepEqual(Object.keys(copy).sort(), codes)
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

test('removed query languages fall back to English; supported query takes precedence', async () => {
  const { resolveLanguage, languageOptions } =
    await import('./locale-settings.ts')
  assert.deepEqual(
    languageOptions.map((x) => x.code),
    ['en', 'zh-CN', 'ar', 'kk'],
  )
  assert.equal(resolveLanguage('ru', 'kk'), 'en')
  assert.equal(resolveLanguage('ar', 'kk'), 'ar')
  assert.equal(resolveLanguage(null, 'kk'), 'kk')
  assert.equal(resolveLanguage(null, 'zh-TW'), 'en')
  assert.equal(resolveLanguage(null, null), 'en')
})
