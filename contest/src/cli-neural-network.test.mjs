import assert from 'node:assert/strict'
import { test } from 'node:test'

test('the Quickstart illustration is a real connected illustrative neural graph', async () => {
  const { neuralLayers, neuralEdges, neuralStage } =
    await import('./cli-neural-network.ts')
  assert.deepEqual(
    neuralLayers.map((layer) => layer.nodes.length),
    [4, 6, 8, 6, 4],
  )
  const nodes = neuralLayers.flatMap((layer) => layer.nodes)
  assert.equal(new Set(nodes.map(({ id }) => id)).size, 28)
  assert.equal(neuralEdges.length, 144)
  assert.ok(neuralEdges.every(({ from, to }) => to.layer === from.layer + 1))
  for (const node of nodes) {
    assert.ok(node.x > 20 && node.x < 570 && node.y > 28 && node.y < 320)
    assert.ok(
      neuralEdges.some(
        ({ from, to }) => from.id === node.id || to.id === node.id,
      ),
    )
  }
  const chapters = ['install', 'configure', 'data', 'train', 'check', 'adapter']
  const modes = chapters.map(neuralStage)
  assert.equal(new Set(modes.map(({ mode }) => mode)).size, 6)
  assert.ok(
    modes.every(
      ({ phases, routes }) => phases.length === 5 && routes.length > 0,
    ),
  )
  assert.ok(
    neuralStage('train').routes.some(
      ({ direction }) => direction === 'backward',
    ),
  )
  assert.ok(
    neuralStage('adapter').routes.some(({ nodes }) => nodes.at(-1).layer === 5),
  )
  const edges = new Set(
    neuralEdges.map(({ from, to }) => `${from.id}:${to.id}`),
  )
  for (const { routes } of modes) {
    for (const { nodes: route, direction } of routes) {
      assert.ok(route.length >= 2)
      for (let i = 1; i < route.length; i++) {
        const [from, to] =
          direction === 'backward'
            ? [route[i], route[i - 1]]
            : [route[i - 1], route[i]]
        if (from.layer < 0 || to.layer > 4) continue
        assert.ok(
          edges.has(`${from.id}:${to.id}`),
          'signal follows a real graph edge',
        )
      }
    }
  }
})
