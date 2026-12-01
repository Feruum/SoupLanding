import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parseExpandedSite as parseSite } from './showcase-model.ts'
import {
  layerMemoryMeasurement,
  projectDetailStory,
} from './project-detail-story.ts'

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
const { projects } = parseSite({
  ...base,
  showcase: { version: 1, projects: extras },
})

test('the four known projects have distinct editorial detail stories', () => {
  const stories = projects.map(projectDetailStory)
  assert.equal(
    new Set(stories.map((story) => story.kind)).size,
    projects.length,
  )
  assert.ok(
    stories.every(
      (story) =>
        story.title &&
        story.text &&
        story.secondaryTitle &&
        story.secondaryText,
    ),
  )
  assert.equal(
    projectDetailStory({ ...projects[0], showcase: undefined, links: [] }),
    undefined,
  )
})

test('the memory meter uses only the supplied measured data, including changes or omissions', () => {
  const project = projects.find((p) => p.id === 'layer-streaming')
  const metric = layerMemoryMeasurement(project)
  assert.equal(metric.peak, '3.32 GB')
  assert.equal(metric.capacity, '4 GB')
  assert.equal(metric.speed, '119.6 tok/s')
  assert.equal(metric.fraction, 3.32 / 4)
  const adjusted = {
    ...project,
    highlights: project.highlights.map((entry) =>
      entry.label?.includes('peak video memory')
        ? { ...entry, value: '2 GB' }
        : entry,
    ),
  }
  assert.equal(layerMemoryMeasurement(adjusted), undefined)
  assert.match(metric.scope, /0\.72\.2/)
  assert.match(metric.scope, /before the NF4 gradient repair/)
  assert.equal(
    layerMemoryMeasurement({ ...project, highlights: [] }),
    undefined,
  )
  assert.equal(layerMemoryMeasurement(projects[0]), undefined)
})

test('compact project cells retain all supplied highlights and only use actual feature data', async () => {
  const { projectContentCells } = await import('./project-detail-story.ts')
  for (const project of projects) {
    const cells = projectContentCells(project)
    assert.equal(cells.length, 3, project.id)
    if (project.highlights.length) {
      assert.deepEqual(
        cells.map(({ value, text }) => ({ value, label: text })),
        project.highlights,
      )
    } else {
      assert.deepEqual(
        cells.map(({ title, text }) => ({ title, text })),
        project.features,
      )
    }
  }
  const arbitrary = {
    ...projects[0],
    links: [],
    highlights: [{ label: 'Only a label' }, { value: '100' }],
    features: [],
  }
  assert.deepEqual(
    projectContentCells(arbitrary).map(({ value, text }) => ({ value, text })),
    [
      { value: undefined, text: 'Only a label' },
      { value: '100', text: undefined },
    ],
  )
  assert.deepEqual(projectContentCells({ ...arbitrary, highlights: [] }), [])
})

test('interactive grid targets resolve to existing feature rows only', async () => {
  const { projectFeatureTarget } = await import('./project-detail-story.ts')
  const cli = projects.find((project) => project.id === 'soup-cli')
  assert.equal(projectFeatureTarget(cli, 'Teach a task'), 'feature-0')
  assert.equal(projectFeatureTarget(cli, 'Decide to ship'), 'feature-3')
  assert.equal(projectFeatureTarget(cli, 'Serve or export'), 'feature-4')
  assert.equal(projectFeatureTarget(cli, 'Not a real feature'), undefined)
  assert.equal(
    projectFeatureTarget({ ...cli, features: [] }, 'Teach a task'),
    undefined,
  )
})

test('stories and measurements are not inferred from unchanged catalogue ids', () => {
  const layer = core.projects.find((p) => p.id === 'layer-streaming')
  assert.equal(projectDetailStory(layer), undefined)
  assert.equal(layerMemoryMeasurement(layer), undefined)
})
