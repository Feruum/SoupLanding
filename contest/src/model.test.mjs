import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import {
  parseSite,
  safeHref,
  imageResource,
  routeFromHash,
  projectHref,
  catalogueSummary,
  filterProjects,
  statusLabel,
  relatedProjects,
  ecosystemMetrics,
} from './model.ts'
import { parseExpandedSite } from './showcase-model.ts'
import {
  denseCatalogue,
  denseCompleteCatalogue,
  denseLatinCatalogue,
} from '../fixtures/site.dense-forty.mjs'

const fixture = (name) =>
  JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
const real = () => parseSite(fixture('../public/site.json'))
const stress = () => parseSite(fixture('../fixtures/site.stress.json'))

test('dense budget fixtures cover all forty records and sixteen features at the prose limits', () => {
  for (const site of [
    denseCatalogue,
    denseLatinCatalogue,
    denseCompleteCatalogue,
  ]) {
    assert.equal(site.projects.length, 40)
    for (const project of site.projects) {
      assert.equal(project.tagline.length, 200)
      assert.equal(project.summary.length, 600)
      assert.equal(project.description.length, 6000)
      assert.equal(project.audience.length, 300)
      assert.equal(project.features.length, 16)
    }
  }
  assert.equal(denseCompleteCatalogue.company.name.length, 60)
  assert.equal(denseCompleteCatalogue.company.tagline.length, 200)
  assert.equal(denseCompleteCatalogue.company.about.length, 1500)
  for (const project of denseCompleteCatalogue.projects) {
    assert.equal(project.id.length, 40)
    assert.equal(project.name.length, 120)
    assert.equal(project.status_note.length, 120)
    assert.equal(project.tags.length, 12)
    assert.equal(project.links.length, 12)
    assert.equal(project.highlights.length, 6)
  }
})

test('the supplied data is the source of all project names', () => {
  assert.equal(real().company.name, 'Soup')
  assert.equal(real().projects.length, 4)
  assert.equal(stress().company.name, 'Acme Labs')
  assert.equal(stress().projects.length, 18)
  assert.equal(
    stress().projects.find((p) => p.id === 'acme-html').name,
    '<b>Not bold</b> & <i>not italic</i>',
  )
})

test('optional blank and null fields are omitted, including list entries', () => {
  const {
    projects: [p],
  } = parseSite({
    company: { name: 'Other' },
    projects: [
      {
        id: 'bare',
        name: 'Bare',
        status: 'beta',
        summary: '  ',
        image: null,
        features: [{ title: '', text: ' ' }],
        tags: ['hi', 'hi', '', null],
        featured: false,
      },
    ],
  })
  assert.equal(p.summary, undefined)
  assert.equal(p.image, undefined)
  assert.deepEqual(p.features, [])
  assert.deepEqual(p.tags, ['hi'])
  assert.equal(p.featured, false)
})

test('only explicitly supported URL protocols are clickable', () => {
  assert.equal(safeHref('https://example.com/docs'), 'https://example.com/docs')
  assert.equal(safeHref('http://example.com'), 'http://example.com/')
  assert.equal(safeHref('mailto:team@example.com'), 'mailto:team@example.com')
  for (const url of [
    'javascript:',
    'data:',
    'file:',
    '//example.com',
    '/local',
    ' ',
    'https:',
  ])
    assert.equal(safeHref(url), undefined)
})

test('images only load from known local assets; external images are links', () => {
  const local = ['images/soup-wall-mark.svg']
  assert.deepEqual(imageResource('images/soup-wall-mark.svg', local), {
    kind: 'local',
    src: './images/soup-wall-mark.svg',
  })
  assert.deepEqual(imageResource('https://example.com/image.png', local), {
    kind: 'external',
    href: 'https://example.com/image.png',
  })
  assert.deepEqual(imageResource('images/missing.png', local), {
    kind: 'unavailable',
  })
  assert.deepEqual(imageResource('javascript:', local), { kind: 'unavailable' })
  assert.deepEqual(
    imageResource('./images/./soup-wall-mark.svg?v=2#mark', local),
    { kind: 'local', src: './images/soup-wall-mark.svg?v=2#mark' },
  )
  assert.deepEqual(imageResource('images/missing.png?v=2', local), {
    kind: 'unavailable',
  })
  assert.deepEqual(
    imageResource('//example.com/images/soup-wall-mark.svg', local),
    {
      kind: 'unavailable',
    },
  )
})

test('catalogue copy falls back to the first description paragraph', () => {
  const project = {
    ...real().projects[0],
    summary: undefined,
    tagline: undefined,
    description: '\n\nFirst paragraph.\r\n  \r\nFurther detail.',
  }
  assert.equal(catalogueSummary(project), 'First paragraph.')
  assert.equal(
    catalogueSummary({ ...project, tagline: 'A slogan' }),
    'A slogan',
  )
  assert.equal(
    catalogueSummary({ ...project, summary: 'A summary', tagline: 'A slogan' }),
    'A summary',
  )
  assert.equal(
    catalogueSummary({ ...project, description: undefined }),
    undefined,
  )
})

test('hash routes work without server rewrites and handle unknown fragments', () => {
  assert.deepEqual(routeFromHash(''), { view: 'home' })
  assert.deepEqual(routeFromHash('#/projects'), {
    view: 'home',
    section: 'projects',
  })
  assert.deepEqual(routeFromHash('#/about'), { view: 'about' })
  assert.deepEqual(routeFromHash(projectHref('layer-streaming')), {
    view: 'project',
    id: 'layer-streaming',
  })
  assert.deepEqual(routeFromHash('#/docs'), { view: 'docs' })
  assert.deepEqual(routeFromHash('#/docs/layer-streaming#read%20this'), {
    view: 'docs',
    slug: 'layer-streaming',
    anchor: 'read this',
  })
  assert.deepEqual(routeFromHash('#/docs/layer-streaming#%zz'), {
    view: 'not-found',
  })
  assert.deepEqual(routeFromHash('#/other'), { view: 'not-found' })
})

test('all 40 projects remain visible by default and filters compose', () => {
  const projects = parseSite({
    company: { name: 'Test' },
    projects: Array.from({ length: 40 }, (_, i) => ({
      id: `p-${i}`,
      name: `Project ${i}`,
      status: i % 2 ? 'beta' : 'released',
      category: i >= 20 ? 'Research' : 'Tools',
      tags: ['tag'],
    })),
  }).projects
  assert.equal(
    filterProjects(projects, { query: '', status: '', category: '' }).length,
    40,
  )
  assert.deepEqual(
    filterProjects(projects, {
      query: 'project 21',
      status: 'beta',
      category: 'Research',
    }).map((p) => p.id),
    ['p-21'],
  )
})

test('unknown status is unchanged and parent lookup tolerates an orphan', () => {
  assert.equal(statusLabel('released'), 'Released')
  assert.equal(statusLabel('in_development'), 'In development')
  assert.equal(statusLabel('sunset_2027'), 'sunset_2027')
  const projects = stress().projects
  const orphan = projects.find((p) => p.id === 'acme-orphan')
  assert.equal(relatedProjects(orphan, projects).parent, undefined)
  const parent = projects.find((p) => p.id === 'acme-01')
  assert.ok(
    relatedProjects(parent, projects).children.some(
      (p) => p.id === 'acme-child',
    ),
  )
})

test('dashboard reports only real counts from the supplied data', () => {
  const stats = ecosystemMetrics(real().projects)
  assert.equal(stats.total, 4)
  assert.equal(stats.released, 1)
  assert.equal(stats.features, 12)
  assert.equal(stats.githubLinks, 2)
  assert.deepEqual(
    stats.statuses.map(({ status, count }) => [status, count]),
    [
      ['released', 1],
      ['beta', 2],
      ['in_development', 1],
    ],
  )
  const awkward = ecosystemMetrics(stress().projects)
  assert.equal(awkward.total, 18)
  assert.equal(
    awkward.statuses.reduce((sum, entry) => sum + entry.count, 0),
    18,
  )
  assert.ok(awkward.statuses.some((entry) => entry.status === 'sunset_2027'))
})

test('partial links retain the supplied label or kind without becoming clickable', () => {
  const input = {
    company: { name: 'Other', links: [{ label: 'Coming soon' }, {}] },
    projects: [
      {
        id: 'one',
        name: 'One',
        status: 'beta',
        links: [{ kind: 'docs', url: null }],
      },
    ],
  }
  const parsed = parseSite(input)
  assert.deepEqual(parsed.company.links, [
    { kind: undefined, label: 'Coming soon', url: '' },
  ])
  assert.deepEqual(parsed.projects[0].links, [
    { kind: 'docs', label: undefined, url: '' },
  ])
  assert.equal(safeHref(parsed.projects[0].links[0].url), undefined)
})

test('same IDs and names do not activate extensions from an earlier catalogue', () => {
  const base = fixture('../public/site.json')
  const replacement = {
    ...base,
    projects: base.projects.map((p) => ({
      ...p,
      summary: 'Replacement summary',
    })),
  }
  const site = parseSite(replacement)
  assert.equal(site.showcase, undefined)
  assert.ok(
    site.projects.every(
      (p) => p.showcase === undefined && p.summary === 'Replacement summary',
    ),
  )
})

test('extension blocks attach to the current project without overriding core records', () => {
  const site = parseExpandedSite({
    company: { name: 'Current company' },
    projects: [
      {
        id: 'one',
        name: 'Current project',
        status: 'released',
        summary: 'Current summary',
      },
    ],
    showcase: {
      version: 1,
      company: { name: 'Incorrect company' },
      projects: {
        one: {
          name: 'Incorrect project',
          status: 'beta',
          summary: 'Incorrect summary',
          scene: { kind: 'generic', title: 'A supplied scene', steps: [] },
        },
        unattached: {
          scene: { kind: 'generic', title: 'Unattached', steps: [] },
        },
      },
      decorations: { world: true },
    },
  })
  assert.equal(site.company.name, 'Current company')
  assert.equal(site.projects[0].name, 'Current project')
  assert.equal(site.projects[0].status, 'released')
  assert.equal(site.projects[0].summary, 'Current summary')
  assert.deepEqual(site.projects[0].showcase.scene, {
    kind: 'generic',
    title: 'A supplied scene',
    steps: [],
  })
  assert.equal(site.projects[0].showcase.name, undefined)
  assert.equal(site.showcase.decorations.world, true)
})

test('competition mode ignores all extended data even when it is well formed', () => {
  const supplied = fixture('../public/site.json')
  const extended = {
    ...supplied,
    company: { ...supplied.company, unknown: 'Extra company field' },
    projects: supplied.projects.map((p) => ({
      ...p,
      unknown: 'Extra project field',
      showcase: {
        scene: { kind: 'terminal', title: 'Extra title', steps: [] },
      },
    })),
    showcase: {
      version: 1,
      decorations: { world: true },
      projects: {
        [supplied.projects[0].id]: {
          scene: { kind: 'generic', title: 'Extra scene', steps: [] },
        },
      },
    },
  }
  assert.ok(parseExpandedSite(extended).showcase?.decorations?.world)
  assert.deepEqual(parseSite(extended), parseSite(supplied))
})
