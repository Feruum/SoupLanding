import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseSite } from './model.ts'
import * as home from './home-story.ts'
import * as hero from './product-hero.ts'
const { projects } = parseSite(
  JSON.parse(
    readFileSync(new URL('../public/site.json', import.meta.url), 'utf8'),
  ),
)

test('each small catalogue record has exactly one portfolio layer, in source order', () => {
  assert.equal(typeof home.portfolioProjects, 'function')
  assert.deepEqual(
    home.portfolioProjects(projects).map((p) => p.id),
    projects.map((p) => p.id),
  )
  assert.equal(home.portfolioProjects(projects.slice(0, 2)).length, 2)
  assert.deepEqual(home.portfolioProjects([]), [])
  assert.deepEqual(home.portfolioProjects(projects.slice(0, 1)), [])
  assert.deepEqual(
    home.portfolioProjects([...projects, { ...projects[0], id: 'fifth' }]),
    [],
  )
})

test('identity combines the existing project tone with a matching recognizable glyph, never invents generic identity', () => {
  assert.equal(typeof hero.projectIdentity, 'function')
  assert.deepEqual(projects.map(hero.projectIdentity), [
    { tone: 'terminal', glyph: 'terminal' },
    { tone: 'layers', glyph: 'layers' },
    { tone: 'workspace', glyph: 'monitor' },
    { tone: 'shield', glyph: 'shield' },
  ])
  const unknown = { ...projects[0], category: 'other', showcase: undefined }
  assert.deepEqual(hero.projectIdentity(unknown), {
    tone: 'generic',
    glyph: undefined,
  })
})

test('home resource carousel lists actual documentation/research destinations, not duplicate project cards', () => {
  const resources = home.homeResources(projects)
  assert.ok(resources.length > 0)
  assert.ok(!resources.some((r) => r.href.startsWith('#/projects/')))
  assert.ok(
    resources.some((r) => r.category === 'Research' && r.title === 'Paper'),
  )
  assert.equal(new Set(resources.map((r) => r.href)).size, resources.length)
})
