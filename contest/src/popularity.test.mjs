import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSite } from './model.ts'
import {
  projectPopularity,
  cataloguePopularity,
  downloadSeries,
} from './popularity.ts'
const json = (path) =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))
const snapshot = json('./popularity.snapshot.json')
const site = parseSite(json('../public/site.json'))
const stress = parseSite(json('../fixtures/site.stress.json'))

test('the public snapshot attaches to real source links, never just a project name', () => {
  const matches = cataloguePopularity(site.projects, snapshot)
  assert.equal(matches.downloads.length, 1)
  assert.equal(matches.downloads[0].project.name, 'Soup CLI')
  assert.equal(matches.repositories.length, 2)
  assert.equal(
    projectPopularity(
      site.projects.find((p) => p.id === 'soup-wall'),
      snapshot,
    ).repositories[0].stars,
    snapshot.repositories.find((r) =>
      r.url.toLowerCase().endsWith('/soup-wall'),
    ).stars,
  )
  assert.deepEqual(cataloguePopularity(stress.projects, snapshot), {
    downloads: [],
    repositories: [],
  })
  const renamed = { ...site.projects[0], name: 'Soup CLI', links: [] }
  assert.deepEqual(projectPopularity(renamed, snapshot), {
    downloads: [],
    repositories: [],
  })
})
test('download chart uses the actual daily values and cumulative sum', () => {
  const item = snapshot.downloads[0]
  const cumulative = downloadSeries(item.points, 'cumulative'),
    daily = downloadSeries(item.points, 'daily')
  assert.equal(cumulative.length, item.points.length)
  assert.equal(
    cumulative.at(-1).value,
    item.points.reduce((n, p) => n + p.downloads, 0),
  )
  assert.equal(daily[0].value, item.points[0].downloads)
  assert.equal(daily.at(-1).value, item.points.at(-1).downloads)
  assert.deepEqual(
    downloadSeries(
      [
        { date: '2026-01-01', downloads: 4 },
        { date: '2026-01-02', downloads: 7 },
      ],
      'cumulative',
    ).map((p) => p.value),
    [4, 11],
  )
  assert.equal(
    daily.slice(-7).reduce((sum, p) => sum + p.value, 0),
    item.weekly,
  )
  assert.equal(
    daily.slice(-30).reduce((sum, p) => sum + p.value, 0),
    item.monthly,
  )
})
