import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { composeShowcaseSite } from './compose.ts'

test('composition adds only showcase; original core objects are untouched', () => {
  const base = {
    schema: 1,
    company: { name: 'Original' },
    projects: [{ id: 'alpha', name: 'Alpha', status: 'released' }],
  }
  const extras = {
    version: 1,
    company: { name: 'Replacement' },
    projects: {
      alpha: { scene: { kind: 'generic', title: 'Example', steps: [] } },
      missing: { scene: { kind: 'generic', title: 'Detached', steps: [] } },
    },
    decorations: { world: true },
  }
  const result = composeShowcaseSite(base, extras)
  assert.deepEqual(result.company, { name: 'Original' })
  assert.deepEqual(result.projects, [
    { id: 'alpha', name: 'Alpha', status: 'released' },
  ])
  assert.equal(result.showcase.projects.alpha.scene.title, 'Example')
  assert.equal(result.showcase.projects.missing, undefined)
  assert.equal(result.showcase.company, undefined)
  assert.equal(base.showcase, undefined)
  assert.equal(extras.projects.missing.scene.title, 'Detached')
})

test('unchanged original JSON matches the preserved kit SHA-256', () => {
  const buffer = readFileSync(new URL('../public/site.json', import.meta.url))
  assert.equal(
    createHash('sha256').update(buffer).digest('hex'),
    '92e92947bbb25287078056efe1f70ce3189ddaf14440d6ccfba26d35ec795e7a',
  )
})

test('the live composer reads the refreshed snapshot and shipped archive manifest', async () => {
  const { readShowcaseSite } = await import('./compose.ts')
  const { parseExpandedSite: parseSite } =
    await import('../src/showcase-model.ts')
  const base = JSON.parse(
    readFileSync(new URL('../public/site.json', import.meta.url)),
  )
  const snapshot = JSON.parse(
    readFileSync(new URL('../src/popularity.snapshot.json', import.meta.url)),
  )
  const manifest = JSON.parse(
    readFileSync(new URL('../../src/soup/docs/manifest.json', import.meta.url)),
  )
  const composed = JSON.parse(readShowcaseSite())
  assert.deepEqual(composed.company, base.company)
  assert.deepEqual(composed.projects, base.projects)
  assert.deepEqual(composed.showcase.popularity, snapshot)
  assert.deepEqual(
    composed.showcase.archive.slugs,
    manifest.documents.map((doc) => doc.slug),
  )
  const parsed = parseSite(composed)
  assert.equal(parsed.showcase.about.title, 'AI tools built in Kazakhstan')
  assert.match(parsed.showcase.about.description, /based in Kazakhstan/)
  assert.match(parsed.showcase.team.description, /Based in Kazakhstan/)
  const contributors = parsed.showcase.team.contributors
  assert.equal(contributors.length, 40)
  assert.equal(parsed.showcase.team.contributorsRetrieved, '2026-12-02')
  assert.equal(
    new Set(contributors.map((person) => person.name.toLowerCase())).size,
    40,
  )
  assert.ok(
    contributors.every(
      (person, index) =>
        person.commits > 0 &&
        (!index || contributors[index - 1].commits >= person.commits) &&
        person.links[0].url === `https://github.com/${person.name}` &&
        person.name.toLowerCase() !== 'makazhanalpamys',
    ),
  )
  assert.equal(parsed.showcase.archive.slugs.length, 131)
  assert.equal(parsed.showcase.home.modules.length, 4)
  assert.ok(
    parsed.showcase.home.modules.every(
      (module) => module.purpose && module.audience,
    ),
  )
  assert.equal(parsed.projects.filter((p) => p.showcase.scene).length, 4)
  assert.equal(
    parsed.projects.find((p) => p.showcase.scene.kind === 'terminal').showcase
      .quickstart.length,
    6,
  )
})

test('archive labels derive from one canonical manifest and version', async () => {
  const { readShowcaseSite } = await import('./compose.ts')
  const runtime = JSON.parse(readShowcaseSite())
  const archive = runtime.showcase.archive
  const intro = runtime.showcase.projects[archive.projectId].quickstartIntro
  assert.ok(intro.archiveLabel.includes(archive.version))
  assert.equal(intro.archiveLabel, `Archived guide · v${archive.version}`)
  assert.ok(runtime.showcase.home.platformDescription.includes(archive.version))
})
