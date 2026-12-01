import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parseExpandedSite as parseSite } from './showcase-model.ts'
import {
  activeJourneyStep,
  cliGuide,
  filterRecipes,
  journeySceneStation,
  parseRecipeCatalog,
} from './cli-journey.ts'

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
const cli = site.projects.find((project) => project.id === 'soup-cli')
const catalog = JSON.parse(
  readFileSync(
    new URL('../../src/soup/docs/pages/recipe-catalog.json', import.meta.url),
    'utf8',
  ),
)

test('guide is sourced from runtime data and has six ordered chapters', () => {
  const guide = cliGuide(cli)
  assert.deepEqual(
    guide.map((step) => step.id),
    ['install', 'configure', 'data', 'train', 'check', 'adapter'],
  )
  assert.ok(guide[0].code.includes(cli.install))
  assert.match(guide[3].code, /soup train --config soup.yaml/)
  assert.deepEqual(cliGuide({ ...cli, showcase: undefined }), [])
  assert.equal(guide[4].code, undefined)
  assert.equal(guide[4].file, undefined)
  assert.match(guide[4].description, /held-out/)
  assert.ok(
    guide.every((step) => !step.note),
    'No explanatory notes under the walkthrough steps',
  )
  assert.deepEqual(
    cliGuide(site.projects.find((p) => p.id === 'soup-wall')),
    [],
  )
})
test('scroll resolves the last chapter crossed without requiring animation', () => {
  assert.equal(activeJourneyStep([210, 540, 870], 180), 0)
  assert.equal(activeJourneyStep([-120, 179, 509], 180), 1)
  assert.equal(activeJourneyStep([-500, -170, 160], 180), 2)
  assert.equal(activeJourneyStep([220, 500, 750], 180), 0)
})
test('the recipe inventory uses every documented row without inventing new records', () => {
  const recipes = parseRecipeCatalog(catalog.blocks)
  assert.equal(recipes.length, 171)
  assert.equal(new Set(recipes.map((recipe) => recipe.name)).size, 171)
  assert.equal(recipes.filter((recipe) => recipe.task === 'SFT').length, 104)
  assert.deepEqual(
    recipes.filter((recipe) => !recipe.available).map((recipe) => recipe.name),
    ['kimi-k2-sft', 'kimi-k2-thinking-grpo'],
  )
  assert.ok(
    recipes.every(
      (recipe) => recipe.anchor && recipe.model && recipe.description,
    ),
  )
  assert.equal(
    parseRecipeCatalog([{ kind: 'html', html: '<p>No tables available</p>' }])
      .length,
    0,
  )
})
test('recipe filtering combines text and task, handles empty and case-insensitive queries', () => {
  const recipes = parseRecipeCatalog(catalog.blocks)
  const results = filterRecipes(recipes, '  QWEN ', 'DPO')
  assert.ok(results.length > 0)
  assert.ok(
    results.every(
      (recipe) =>
        recipe.task === 'DPO' &&
        JSON.stringify(recipe).toLowerCase().includes('qwen'),
    ),
  )
  assert.deepEqual(filterRecipes(recipes, 'not-a-model-at-all', ''), [])
  assert.equal(filterRecipes(recipes, '', '').length, 171)
})

test('prerequisites and archival context are supplied with the quickstart', () => {
  const intro = cli.showcase.quickstartIntro
  assert.match(intro.archiveLabel, /Archived guide/i)
  assert.ok(intro.prerequisites.some((text) => /Python 3\.11/.test(text)))
  assert.ok(intro.prerequisites.some((text) => /GPU/.test(text)))
})
test('a core CLI record has no quickstart without runtime data', () => {
  assert.deepEqual(cliGuide(core.projects.find((p) => p.id === 'soup-cli')), [])
})

test('an explicitly configured quickstart can contain a text-only check step', () => {
  const configured = {
    ...cli,
    id: 'different-cli',
    links: [],
    showcase: {
      scene: { kind: 'terminal', title: 'Guide', steps: [] },
      quickstart: [
        {
          id: 'check',
          title: 'Check the model',
          description: 'Evaluate held-out examples',
          note: 'Use separate examples.',
        },
      ],
    },
  }
  assert.equal(cliGuide(configured).length, 1)
  assert.equal(cliGuide(configured)[0].id, 'check')
  assert.equal(cliGuide(configured)[0].code, undefined)
})

test('scene stations follow chapter identity, including the held-out check', () => {
  assert.equal(journeySceneStation('install'), 'input')
  assert.equal(journeySceneStation('configure'), 'input')
  assert.equal(journeySceneStation('data'), 'input')
  assert.equal(journeySceneStation('train'), 'compute')
  assert.equal(journeySceneStation('check'), 'output')
  assert.equal(journeySceneStation('adapter'), 'output')
})
