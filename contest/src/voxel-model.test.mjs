import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createVoxelModel,
  voxelSurface,
  projectVoxelSurface,
  moduleDefinitions,
  openingOffsets,
  interpolateOffsets,
  defaultMemoryCamera,
  memoryAnnotations,
} from './voxel-model.ts'

test('the memory illustration contains only five flat weight slabs and a real destination buffer', () => {
  const model = createVoxelModel('layers', -1)
  assert.equal(
    moduleDefinitions.layers.length,
    5,
    'only layers are interactive',
  )
  for (const [index, module] of moduleDefinitions.layers.entries()) {
    const slab = model.filter((v) => v.part === module.id)
    assert.equal(
      new Set(slab.map((v) => v.z)).size,
      1,
      'no ornamental raised cubes',
    )
    assert.equal(slab.length, 64)
    const offset = openingOffsets('layers', module.id, index)[module.id]
    const placed = slab.map((v) => [
      v.x + offset[0],
      v.y + offset[1],
      v.z + offset[2],
    ])
    assert.ok(
      placed.every(
        ([x, y, z]) => x >= 15 && x <= 22 && y >= -9 && y <= -2 && z === 1,
      ),
      'active weights move inside the VRAM slot',
    )
    assert.ok(
      placed.every(
        ([x, y, z]) =>
          !model.some(
            (v) => v.part === 'gpu' && v.x === x && v.y === y && v.z === z,
          ),
      ),
    )
  }
  assert.equal(
    new Set(model.map((v) => [v.x, v.y, v.z].join(','))).size,
    model.length,
  )
  assert.deepEqual(
    [...new Set(model.map((v) => v.part))].sort(),
    ['gpu', ...moduleDefinitions.layers.map((module) => module.id)].sort(),
  )
})

test('the projection changes with rotation and actual transferred slab coordinates', () => {
  const model = createVoxelModel('layers', -1)
  const surface = voxelSurface(model)
  const initial = projectVoxelSurface(model, surface, 0.7, 0.53)
  assert.ok(initial.length > 40)
  assert.ok(initial.every((f) => !/NaN|Infinity/.test(f.points)))
  assert.notEqual(
    JSON.stringify(initial),
    JSON.stringify(projectVoxelSurface(model, surface, 1.5, 0.53)),
  )
  for (const module of moduleDefinitions.layers) {
    const target = openingOffsets('layers', module.id, -1)
    assert.notDeepEqual(
      projectVoxelSurface(model, surface, 0.7, 0.53, target),
      initial,
    )
    const memoryFaces = initial.filter((f) => f.part === 'gpu')
    assert.deepEqual(
      projectVoxelSurface(model, surface, 0.7, 0.53, target).filter(
        (f) => f.part === 'gpu',
      ),
      memoryFaces,
      'stationary buffer stays stationary',
    )
  }
})

test('internal faces disappear and a cube has three visible faces at an oblique angle', () => {
  const one = [{ x: 0, y: 0, z: 0, material: 'accent' }]
  const two = [...one, { x: 1, y: 0, z: 0, material: 'deep' }]
  assert.equal(voxelSurface(one).length, 6)
  assert.equal(voxelSurface(two).length, 10)
  assert.equal(projectVoxelSurface(one, voxelSurface(one), 0.7, 0.5).length, 3)
})

test('weights clear the RAM stack before descending, return in reverse order, and never share the slot', () => {
  const a = openingOffsets('layers', 'layer-4', 4)
  const b = openingOffsets('layers', 'layer-2', 2)
  assert.deepEqual(interpolateOffsets({}, a, 0)['layer-4'], [0, 0, 0])
  assert.deepEqual(interpolateOffsets({}, a, 0.5)['layer-4'], [15, -9, 0])
  assert.deepEqual(interpolateOffsets({}, a, 1), a)
  assert.deepEqual(interpolateOffsets(a, {}, 0.5)['layer-4'], [15, -9, 0])
  assert.deepEqual(interpolateOffsets(a, {}, 1)['layer-4'], [0, 0, 0])
  assert.deepEqual(interpolateOffsets(a, b, 0.5), {
    'layer-4': [0, 0, 0],
    'layer-2': [0, 0, 0],
  })
  assert.deepEqual(interpolateOffsets(a, b, 1)['layer-2'], b['layer-2'])
  const partial = interpolateOffsets({}, a, 0.7)
  assert.deepEqual(
    interpolateOffsets(partial, b, 0)['layer-4'],
    partial['layer-4'],
    'interrupt without jumping',
  )
})

test('the default memory view separates RAM and VRAM with a clear transfer path', () => {
  const model = createVoxelModel('layers', -1)
  const faces = projectVoxelSurface(
    model,
    voxelSurface(model),
    defaultMemoryCamera.yaw,
    defaultMemoryCamera.pitch,
  )
  const { labels, arrow } = memoryAnnotations(faces, null)
  assert.equal(labels.length, 2)
  assert.ok(
    arrow && arrow.endX - arrow.startX > 24,
    'transfer arrow sits in the clear horizontal gap',
  )
  assert.ok(labels[0].x < labels[1].x, 'RAM is on the left in the opening view')
  assert.equal(labels[0].y, labels[1].y, 'captions share one baseline')
  assert.ok(labels[1].x - labels[0].x >= 150, 'memory captions cannot overlap')
})

test('memory captions stay separate at oblique and reversed rotation angles', () => {
  const model = createVoxelModel('layers', -1)
  const surface = voxelSurface(model)
  for (const yaw of [0, 0.54, Math.PI / 2, Math.PI, Math.PI * 1.5]) {
    const faces = projectVoxelSurface(model, surface, yaw, 0.62)
    const { labels } = memoryAnnotations(faces, null)
    assert.ok(Math.abs(labels[0].x - labels[1].x) >= 150)
    assert.ok(
      labels.every(
        (label) => label.x >= 72 && label.x <= 568 && label.y <= 490,
      ),
    )
  }
})
