import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parseExpandedSite as parseSite } from './showcase-model.ts'
import {
  heroScene,
  featureEvidence,
  projectFeatureSections,
} from './product-hero.ts'

const base = JSON.parse(
  readFileSync(new URL('../public/site.json', import.meta.url), 'utf8'),
)
const extras = JSON.parse(
  readFileSync(
    new URL('../data/showcase-projects.json', import.meta.url),
    'utf8',
  ),
)
const core = parseSite(base)
const site = parseSite({
  ...base,
  showcase: { version: 1, projects: extras },
})

test('the supplied projects have distinct runtime-configured interactive experiences', () => {
  assert.deepEqual(
    Object.fromEntries(site.projects.map((p) => [p.id, heroScene(p).kind])),
    {
      'soup-cli': 'terminal',
      'layer-streaming': 'layers',
      'soup-zero': 'workspace',
      'soup-wall': 'shield',
    },
  )
})
test('unknown products and replacements do not inherit fictional product visuals', () => {
  const replacement = {
    ...site.projects[0],
    showcase: undefined,
    links: [],
    name: 'Other project',
  }
  assert.equal(heroScene(replacement).kind, 'generic')
  assert.deepEqual(heroScene(replacement).steps, [])
  assert.equal(featureEvidence(replacement, 'Teach a task'), undefined)
  assert.deepEqual(projectFeatureSections(replacement), replacement.features)
})
test('each known scene has distinct controls and every supplied feature has meaningful evidence', () => {
  for (const project of site.projects) {
    const scene = heroScene(project)
    if (scene.kind === 'terminal') assert.deepEqual(scene.steps, [])
    else assert.ok(scene.steps.length >= 3)
    assert.equal(
      new Set(scene.steps.map((s) => s.label)).size,
      scene.steps.length,
    )
    assert.ok(scene.steps.every((s) => s.detail.length > 0))
    for (const feature of projectFeatureSections(project)) {
      const item = featureEvidence(project, feature.title)
      assert.ok(item, `${project.id}: ${feature.title}`)
      assert.ok(item.examples.length > 0)
      assert.equal(
        new Set(item.examples.map((example) => example.name)).size,
        item.examples.length,
      )
      assert.ok(
        item.examples.every(
          (example) => !example.note && (example.code || example.rows?.length),
        ),
      )
    }
  }
})

test('all four projects have complete sections while preserving supplied features', () => {
  assert.deepEqual(
    Object.fromEntries(
      site.projects.map((p) => [p.id, projectFeatureSections(p).length]),
    ),
    {
      'soup-cli': 6,
      'layer-streaming': 4,
      'soup-zero': 4,
      'soup-wall': 4,
    },
  )
  for (const p of site.projects)
    assert.deepEqual(
      projectFeatureSections(p).slice(0, p.features.length),
      p.features,
    )
  const layer = site.projects.find((p) => p.id === 'layer-streaming')
  const measured = featureEvidence(layer, 'Measured laptop run').examples[0]
    .rows
  for (const h of layer.highlights)
    assert.ok(measured.some((r) => r.label === h.label && r.value === h.value))
  assert.ok(
    !projectFeatureSections({ ...layer, highlights: [] }).some(
      (f) => f.title === 'Measured laptop run',
    ),
  )
})

test('training data example is valid JSON Lines', () => {
  const data = featureEvidence(
    site.projects.find((p) => p.id === 'soup-cli'),
    'Teach a task',
  ).examples[0].code
  assert.ok(data.split('\n').every((line) => JSON.parse(line).output))
})

test('updated canonical records do not inherit obsolete historical measurement or availability', () => {
  const layer = site.projects.find((p) => p.id === 'layer-streaming')
  const updated = {
    ...layer,
    highlights: [...layer.highlights, { label: 'new metric', value: '9' }],
  }
  assert.equal(featureEvidence(updated, 'Measured laptop run'), undefined)
  assert.ok(
    !projectFeatureSections(updated).some(
      (f) => f.title === 'Measured laptop run',
    ),
  )
  for (const [id, title] of [
    ['soup-wall', 'Deployment and status'],
    ['soup-zero', 'Availability and plans'],
  ]) {
    const released = {
      ...site.projects.find((p) => p.id === id),
      status: 'released',
      status_note: 'New release',
    }
    assert.equal(featureEvidence(released, title), undefined)
    assert.ok(!projectFeatureSections(released).some((f) => f.title === title))
  }
})

test('base catalogue records without showcase data do not activate product extras', () => {
  for (const project of core.projects) {
    assert.equal(heroScene(project).kind, 'generic')
    assert.deepEqual(projectFeatureSections(project), project.features)
    assert.equal(
      featureEvidence(project, project.features[0]?.title),
      undefined,
    )
  }
})

test('changing the project identity does not prevent explicitly supplied scene and evidence', () => {
  const project = {
    ...site.projects[0],
    id: 'new-name',
    links: [],
    name: 'New company',
    showcase: {
      scene: { kind: 'terminal', title: 'New workflow', steps: [] },
      featureSections: [{ title: 'New feature', text: 'New explanation' }],
      featureEvidence: {
        'New feature': {
          label: 'New evidence',
          detail: 'New detail',
          items: ['New item'],
          examples: [
            {
              name: 'Sample',
              title: 'Sample',
              code: 'Example',
              note: 'Example only',
            },
          ],
        },
      },
    },
  }
  assert.equal(heroScene(project).title, 'New workflow')
  assert.equal(projectFeatureSections(project).at(-1).title, 'New feature')
  assert.equal(featureEvidence(project, 'New feature').label, 'New evidence')
})

test('the workspace demo checks distinct held-out examples', () => {
  const lab = site.projects.find((p) => p.id === 'soup-zero').showcase.lab
  const trainingInputs = new Set(lab.teach.rows.map(([input]) => input))
  assert.ok(lab.check.rows.every(([input]) => !trainingInputs.has(input)))
  assert.ok(lab.check.rows.length >= 3)
})

test('incomplete optional scenes never create an empty interactive stage', async () => {
  const { hasInteractiveHero } = await import('./product-hero.ts')
  for (const project of site.projects) {
    assert.equal(hasInteractiveHero(project), true)
  }
  const terminal = site.projects[0]
  assert.equal(
    hasInteractiveHero({
      ...terminal,
      showcase: { scene: terminal.showcase.scene },
    }),
    false,
  )
  const workspace = site.projects.find((project) => project.id === 'soup-zero')
  assert.equal(
    hasInteractiveHero({
      ...workspace,
      showcase: {
        ...workspace.showcase,
        lab: { ...workspace.showcase.lab, check: undefined },
      },
    }),
    false,
  )
})

test('core category colours are decorative and do not activate project demonstrations', async () => {
  const { projectTone, hasInteractiveHero } = await import('./product-hero.ts')
  assert.deepEqual(
    core.projects.map((project) => projectTone(project)),
    ['terminal', 'layers', 'workspace', 'shield'],
  )
  for (const project of core.projects) {
    assert.equal(heroScene(project).kind, 'generic')
    assert.equal(hasInteractiveHero(project), false)
  }
  assert.equal(
    projectTone({ ...core.projects[0], category: 'Other' }),
    'generic',
  )
  assert.equal(
    projectTone({ ...site.projects[0], category: 'Research' }),
    'terminal',
  )
})
