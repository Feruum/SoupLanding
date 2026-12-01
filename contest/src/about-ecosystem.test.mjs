import test from 'node:test'
import assert from 'node:assert/strict'
import {
  moduleLayouts,
  isoPoint,
  voxelFaces,
  buildModule,
} from './about-ecosystem.ts'
test('isometric projection gives each world axis a distinct direction', () => {
  const [x, y] = isoPoint(0, 0, 0)
  assert.ok(isoPoint(1, 0, 0)[0] > x)
  assert.ok(isoPoint(0, 1, 0)[0] < x)
  assert.ok(isoPoint(1, 0, 0)[1] > y)
  assert.ok(isoPoint(0, 0, 1)[1] < y)
})
test('each of the four product modules has its own volumetric geometry', () => {
  const names = Object.keys(moduleLayouts)
  assert.deepEqual(names, ['terminal', 'layers', 'shield', 'workspace'])
  const shapes = names.map((name) => buildModule(name))
  for (const boxes of shapes) {
    assert.ok(boxes.length > 6)
    assert.ok(boxes.every((b) => b.w > 0 && b.d > 0 && b.h > 0))
  }
  assert.equal(new Set(shapes.map((boxes) => JSON.stringify(boxes))).size, 4)
  const prism = voxelFaces({
    x: 0,
    y: 0,
    z: 0,
    w: 5,
    d: 5,
    h: 5,
    material: 'accent',
  })
  assert.equal(prism.length, 3)
  assert.ok(prism.every((face) => face.points.split(' ').length === 4))
})
