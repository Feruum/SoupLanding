import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseSite } from './model.ts'
import { parseExpandedSite } from './showcase-model.ts'
import { productSnapshot } from './product-snapshot.ts'

const base = JSON.parse(
  readFileSync(new URL('../public/site.json', import.meta.url), 'utf8'),
)
const extras = JSON.parse(
  readFileSync(
    new URL('../data/showcase-projects.json', import.meta.url),
    'utf8',
  ),
)
const expanded = parseExpandedSite({
  ...base,
  showcase: { version: 1, projects: extras },
})
const project = (id) => expanded.projects.find((p) => p.id === id)

test('a memory snapshot starts with one layer in VRAM, without user selection', () => {
  const data = productSnapshot(project('layer-streaming'))
  assert.equal(data.kind, 'layers')
  assert.equal(data.layers.length, 5)
  assert.equal(data.layers.filter((layer) => layer.resident).length, 1)
  assert.equal(data.active.label, 'Layer 03')
})

test('policy snapshots show the supplied allow and block cases immediately', () => {
  const wall = project('soup-wall')
  const data = productSnapshot(wall)
  assert.equal(data.kind, 'shield')
  assert.deepEqual(
    data.stages.map((stage) => [stage.allowed, stage.blocked, stage.rule]),
    wall.showcase.lab.policyStages.map((stage) => [
      ...stage.requests,
      stage.rule,
    ]),
  )
})

test('the workbench shows original Teach, Check and Run data together', () => {
  const zero = project('soup-zero')
  const data = productSnapshot(zero)
  assert.equal(data.kind, 'workspace')
  assert.deepEqual(data.teachRows, zero.showcase.lab.teach.rows.slice(0, 3))
  assert.deepEqual(data.check, zero.showcase.lab.check.rows[0])
  assert.deepEqual(data.run, zero.showcase.lab.run.rows)
})

test('competition data and CLI have no static showcase snapshot', () => {
  assert.equal(productSnapshot(project('soup-cli')), undefined)
  assert.ok(
    parseSite(base).projects.every((p) => productSnapshot(p) === undefined),
  )
})
