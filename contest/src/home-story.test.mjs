import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseExpandedSite as parseSite } from './showcase-model.ts'
import {
  homeModules,
  homeResources,
  platformExamples,
  portfolioIsProjectIndex,
} from './home-story.ts'

const site = parseSite(
  JSON.parse(
    readFileSync(new URL('../public/site.json', import.meta.url), 'utf8'),
  ),
)

const extra = JSON.parse(
  readFileSync(
    new URL('../data/showcase-extras.json', import.meta.url),
    'utf8',
  ),
)
const archiveScope = new Set(['getting-started', 'layer-streaming', 'paper'])
test('home modules require explicit runtime data and preserve configured relationship labels', () => {
  assert.deepEqual(
    homeModules(site.projects, extra.home).map((m) => m.project.id),
    ['soup-cli', 'layer-streaming', 'soup-zero', 'soup-wall'],
  )
  assert.equal(homeModules(site.projects).length, 0)
  assert.equal(homeModules([], extra.home).length, 0)
  assert.equal(
    homeModules(site.projects, extra.home)[1].action,
    'Part of Soup CLI',
  )
})

test('resource slides use actual project routes, dates and safe documentation URLs', () => {
  const resources = homeResources(site.projects, archiveScope)
  assert.ok(resources.every((r) => !r.href.startsWith('#/projects/')))
  assert.ok(
    resources.some(
      (r) => r.category === 'Research' && r.title === 'Paper' && r.archived,
    ),
  )
  assert.ok(resources.some((r) => r.href === '#/docs/getting-started'))
  assert.ok(
    homeResources(site.projects).some(
      (r) => r.href === 'https://trysoup.dev/docs/getting-started',
    ),
  )
  assert.equal(new Set(resources.map((r) => r.href)).size, resources.length)
  assert.deepEqual(homeResources([]), [])
  assert.ok(
    homeResources([
      {
        ...site.projects[0],
        links: [{ kind: 'docs', url: 'javascript:alert(1)' }],
      },
    ]).every((r) => r.href.startsWith('#/')),
  )
})

test('local workbench shows the supplied installation and documented config and training commands', () => {
  const cli = site.projects.find((p) => p.id === 'soup-cli')
  const examples = platformExamples(cli.install, extra.home.platformExamples)
  assert.deepEqual(platformExamples(cli.install), [])
  assert.deepEqual(
    examples.map((example) => example.id),
    ['install', 'config', 'train'],
  )
  assert.ok(examples[0].code.includes(cli.install))
  assert.ok(examples[1].code.includes('task: sft'))
  assert.ok(examples[1].code.includes('train: ./data/train.jsonl'))
  assert.ok(examples[2].code.includes('soup doctor --config soup.yaml'))
  assert.ok(examples[2].code.includes('soup train --config soup.yaml'))
})

test('the stack replaces the card index only when explicit modules cover every small-catalogue record', () => {
  assert.equal(portfolioIsProjectIndex(site.projects, extra.home), true)
  assert.equal(portfolioIsProjectIndex(site.projects), false)
  assert.equal(
    portfolioIsProjectIndex(site.projects, {
      ...extra.home,
      modules: extra.home.modules.slice(0, 3),
    }),
    false,
  )
  assert.equal(
    portfolioIsProjectIndex(site.projects.slice(0, 1), extra.home),
    false,
  )
})
