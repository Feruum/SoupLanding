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

test('known expanded projects have concise localized cards but strict and replacement data stay exact', async () => {
  const {
    cataloguePresentation,
    presentationText,
    hasCompactPresentation,
    loadPresentationDictionary,
  } = await import('./presentation-copy.ts')
  const dictionary = await loadPresentationDictionary()
  const { parseExpandedSite } = await import('./showcase-model.ts')
  const { parseSite } = await import('./model.ts')
  const source = read('../public/site.json')
  const extras = read('../data/showcase-projects.json')
  const expanded = parseExpandedSite({
    ...source,
    showcase: { version: 1, projects: extras },
  })
  for (const project of expanded.projects) {
    assert.ok(hasCompactPresentation(project))
    assert.ok(cataloguePresentation(project, 'en', true).length <= 112)
    for (const lang of ['zh-CN', 'ar', 'kk']) {
      assert.notEqual(
        cataloguePresentation(project, lang, true, dictionary),
        cataloguePresentation(project, 'en', true),
      )
    }
    const strict = parseSite(source).projects.find((p) => p.id === project.id)
    assert.equal(cataloguePresentation(strict, 'en', true), strict.summary)
    const replacement = {
      ...project,
      summary: 'Unrelated supplied replacement',
    }
    assert.equal(
      cataloguePresentation(replacement, 'ar', true, dictionary),
      'Unrelated supplied replacement',
    )
  }
  assert.notEqual(
    presentationText('Train your first model', 'kk', dictionary),
    'Train your first model',
  )
})
