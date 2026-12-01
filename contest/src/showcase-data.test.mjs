import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseExpandedSite as parseSite } from './showcase-model.ts'
const base = {
  company: { name: 'Catalogue' },
  projects: [
    {
      id: 'one',
      name: 'First',
      status: 'released',
      links: [{ kind: 'github', url: 'https://example.com/one' }],
    },
    { id: 'two', name: 'Second', status: 'beta' },
  ],
}

test('unsupported version discards all extensions', () => {
  const site = parseSite({
    ...base,
    showcase: { version: '1', decorations: { world: true } },
  })
  assert.equal(site.showcase, undefined)
  assert.equal(site.projects[0].showcase, undefined)
})

test('malformed nested blocks are isolated rather than corrupting other sections', () => {
  const site = parseSite({
    ...base,
    showcase: {
      version: 1,
      team: { founders: 'invalid' },
      home: {
        modules: [
          {
            projectId: 'missing',
            kind: 'terminal',
            action: 'Teach',
            icon: 'terminal',
            color: '#123456',
          },
          {
            projectId: 'one',
            kind: 'bogus',
            action: 'Teach',
            icon: 'terminal',
            color: '#123456',
          },
        ],
      },
      archive: {
        projectId: 'missing',
        version: 'v1',
        retrieved: '2026-10-30',
        sourceUrl: 'https://example.com/docs',
        slugs: ['configuration'],
      },
      decorations: { world: true, unknown: 'ignore' },
      projects: {
        one: {
          scene: { kind: 'terminal', title: 'Title', steps: [] },
          lab: { commands: [{ name: 123 }] },
          preview: 'broken',
          quickstart: [],
        },
        missing: { scene: { kind: 'generic', title: 'Unattached', steps: [] } },
      },
    },
  })
  assert.deepEqual(site.showcase.decorations, { world: true })
  assert.equal(site.showcase.archive, undefined)
  assert.equal(site.showcase.team, undefined)
  assert.deepEqual(site.showcase.home?.modules ?? [], [])
  assert.equal(site.projects[0].showcase.scene.kind, 'terminal')
  assert.equal(site.projects[0].showcase.lab, undefined)
  assert.equal(site.projects[0].showcase.preview, undefined)
  assert.equal(site.projects[0].showcase.quickstart, undefined)
  assert.equal(site.projects[1].showcase, undefined)
})

test('valid extensions preserve text and required structures; unknown fields are ignored', () => {
  const site = parseSite({
    ...base,
    showcase: {
      version: 1,
      home: {
        modules: [
          {
            projectId: 'one',
            kind: 'terminal',
            action: 'Teach',
            icon: 'terminal',
            color: '#123456',
            ignored: 'discard',
          },
        ],
        platformProjectId: 'one',
        platformExamples: [
          {
            id: 'config',
            label: 'Configure',
            filename: 'sample.yaml',
            language: 'yaml',
            code: 'mode: example',
          },
        ],
      },
      team: {
        description: 'Team description',
        founders: [
          {
            name: 'A',
            role: 'Founder',
            note: 'Note',
            links: [{ label: 'Website', url: 'https://example.com/a' }],
            avatar: 'not-shipped',
            source: 'https://example.com/team',
          },
        ],
        contributors: [],
      },
      archive: {
        projectId: 'one',
        version: 'v1',
        retrieved: '2026-10-30',
        sourceUrl: 'https://example.com/docs',
        slugs: ['configuration', 'configuration', 'not-in-archive'],
      },
      popularity: {
        retrievedAt: '2026-11-30T00:00:00Z',
        downloads: [
          {
            url: 'https://example.com/downloads',
            source: 'https://example.com/source',
            points: [{ date: '2026-11-01', downloads: 12 }],
            weekly: 12,
            monthly: 12,
          },
        ],
        repositories: [],
      },
      projects: {
        one: {
          scene: {
            kind: 'terminal',
            title: 'Demonstration',
            steps: [{ label: 'Show', detail: 'A supplied step' }],
          },
          detailStory: {
            title: 'Story',
            text: 'Narrative',
            secondaryTitle: 'Next',
            secondaryText: 'Continue',
          },
          featureSections: [{ title: 'Extra', text: 'More' }],
          featureEvidence: {
            Extra: {
              label: 'Evidence',
              detail: 'Description',
              items: ['first item'],
              examples: [
                {
                  name: 'Sample',
                  title: 'Sample file',
                  code: 'example',
                  note: 'Illustration',
                },
              ],
              source: 'https://example.com/reference',
            },
          },
          quickstart: [
            {
              id: 'first',
              title: 'First',
              description: 'Begin',
              file: 'terminal',
              code: 'example',
              note: 'Example',
            },
            {
              id: 'check',
              title: 'Check',
              description: 'Review',
              note: 'No commands',
            },
          ],
          preview: {
            title: 'Preview',
            rows: [{ label: 'Input', value: 'Example' }],
          },
          primaryProjectId: 'two',
          measurement: {
            featureTitle: 'Extra',
            scope: 'Measured result',
            requiredVersionSubstring: 'v1',
            expectedHighlights: [{ label: 'Peak', value: '3 GB' }],
          },
          lab: {
            commands: [
              {
                name: 'show',
                args: 'file',
                caption: 'Example',
                rows: [['File', 'sample']],
              },
            ],
          },
          unknown: 'ignored',
        },
      },
    },
  })
  assert.equal(site.showcase.home.modules[0].action, 'Teach')
  assert.equal(site.showcase.home.modules[0].ignored, undefined)
  assert.equal(site.showcase.team.founders[0].avatar, undefined)
  assert.deepEqual(site.showcase.archive.slugs, ['configuration'])
  assert.equal(site.showcase.popularity.downloads[0].points[0].downloads, 12)
  assert.equal(site.projects[0].showcase.detailStory.kind, 'terminal')
  assert.equal(site.projects[0].showcase.featureSections[0].text, 'More')
  assert.equal(
    site.projects[0].showcase.featureEvidence.Extra.examples[0].code,
    'example',
  )
  assert.equal(site.projects[0].showcase.quickstart[1].file, undefined)
  assert.equal(site.projects[0].showcase.preview.rows[0].value, 'Example')
  assert.deepEqual(site.projects[0].showcase.lab.commands[0].rows, [
    ['File', 'sample'],
  ])
  assert.equal(site.projects[0].showcase.primaryProjectId, 'two')
  assert.equal(site.projects[0].showcase.measurement.scope, 'Measured result')
  assert.equal(site.projects[0].showcase.unknown, undefined)
})

test('workflow modules are limited to the four available distinct renderer positions', () => {
  const projects = Array.from({ length: 5 }, (_, i) => ({
    id: `item-${i}`,
    name: `Item ${i}`,
    status: 'released',
  }))
  const kinds = ['terminal', 'layers', 'workspace', 'shield', 'terminal']
  const site = parseSite({
    schema: 1,
    company: { name: 'Demo' },
    projects,
    showcase: {
      version: 1,
      home: {
        modules: projects.map((p, i) => ({
          projectId: p.id,
          kind: kinds[i],
          action: 'Role',
          color: '#aabbcc',
          icon: ['terminal', 'layers', 'monitor', 'shield', 'terminal'][i],
        })),
      },
    },
  })
  assert.equal(site.showcase.home.modules.length, 4)
  assert.equal(new Set(site.showcase.home.modules.map((m) => m.kind)).size, 4)
})
