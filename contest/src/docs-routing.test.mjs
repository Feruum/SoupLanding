import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parseExpandedSite as parseSite } from './showcase-model.ts'
import {
  accessibleDocs,
  docsHref,
  sourceDocSlug,
  localDocumentationHref,
  localProjectHref,
  soupZeroGuideSlug,
} from './docs-routing.ts'

const real = parseSite(
  JSON.parse(
    readFileSync(new URL('../public/site.json', import.meta.url), 'utf8'),
  ),
)
const manifest = JSON.parse(
  readFileSync(
    new URL('../../src/soup/docs/manifest.json', import.meta.url),
    'utf8',
  ),
)
const stress = parseSite(
  JSON.parse(
    readFileSync(
      new URL('../fixtures/site.stress.json', import.meta.url),
      'utf8',
    ),
  ),
)

const archive = {
  projectId: 'soup-cli',
  version: '0.77.0',
  retrieved: manifest.retrieved,
  sourceUrl: 'https://trysoup.dev/docs',
  slugs: manifest.documents.map((doc) => doc.slug),
}

test('every explicitly supplied archived document has a corresponding local route', () => {
  const scope = accessibleDocs(real.projects, real.company.links, archive)
  assert.equal(scope.size, manifest.documents.length)
  for (const doc of manifest.documents) {
    assert.ok(scope.has(doc.slug))
    assert.equal(
      localDocumentationHref('https://trysoup.dev/docs/' + doc.slug, scope),
      docsHref(doc.slug),
    )
  }
})
test('only canonical known documentation routes are rewritten', () => {
  assert.equal(
    localDocumentationHref(
      'https://trysoup.dev/docs/layer-streaming#read%20this',
      new Set(['layer-streaming']),
    ),
    '#/docs/layer-streaming#read%20this',
  )
  for (const url of [
    'https://other.example/docs/layer-streaming',
    'https://trysoup.dev/docs/unknown',
    'https://trysoup.dev.evil.test/docs/layer-streaming',
    'javascript:alert(1)',
    'https://user@trysoup.dev/docs/layer-streaming',
  ]) {
    assert.equal(sourceDocSlug(url), undefined)
    assert.equal(localDocumentationHref(url), undefined)
  }
})
test('core and replacement data do not silently inherit the archive', () => {
  assert.equal(accessibleDocs(real.projects, real.company.links).size, 0)
  assert.equal(
    accessibleDocs(stress.projects, stress.company.links, archive).size,
    0,
  )
  assert.equal(
    localDocumentationHref('https://trysoup.dev/docs/layer-streaming'),
    undefined,
  )
  assert.deepEqual(
    [
      ...accessibleDocs(real.projects, [], {
        ...archive,
        slugs: ['layer-streaming', 'unknown', 'layer-streaming'],
      }),
    ],
    ['layer-streaming'],
  )
  assert.equal(
    accessibleDocs(real.projects, [], {
      ...archive,
      sourceUrl: 'https://example.org/docs',
    }).size,
    0,
  )
})

test('only the explicit archive scope rewrites original resource links', () => {
  const scope = accessibleDocs(real.projects, [], {
    ...archive,
    slugs: ['layer-streaming'],
  })
  assert.equal(
    localDocumentationHref('https://trysoup.dev/docs/layer-streaming', scope),
    '#/docs/layer-streaming',
  )
  assert.equal(
    localDocumentationHref(
      'https://trysoup.dev/docs/external-validation',
      scope,
    ),
    undefined,
  )
})

test('Soup Zero guide and product links stay local only when explicitly enabled', () => {
  const input = JSON.parse(
    readFileSync(new URL('../public/site.json', import.meta.url), 'utf8'),
  )
  const projects = JSON.parse(
    readFileSync(
      new URL('../data/showcase-projects.json', import.meta.url),
      'utf8',
    ),
  )
  const site = parseSite({ ...input, showcase: { version: 1, projects } })
  const scope = accessibleDocs(site.projects, [], archive)
  const guide = 'https://trysoup.dev/zero/guide'
  assert.equal(sourceDocSlug(guide), soupZeroGuideSlug)
  assert.equal(
    localDocumentationHref(guide, scope),
    docsHref(soupZeroGuideSlug),
  )
  assert.equal(
    localDocumentationHref(guide + '#your-first-model', scope),
    docsHref(soupZeroGuideSlug, 'your-first-model'),
  )
  assert.equal(
    localProjectHref('https://trysoup.dev/zero', site.projects),
    '#/projects/soup-zero',
  )
  assert.equal(
    localProjectHref('https://trysoup.dev/zero', real.projects),
    undefined,
  )
  assert.equal(
    localDocumentationHref(guide, accessibleDocs(real.projects, [], archive)),
    undefined,
  )
  assert.equal(
    localDocumentationHref(guide, accessibleDocs(stress.projects)),
    undefined,
  )
  assert.ok(accessibleDocs(site.projects).has(soupZeroGuideSlug))
})
