import test from 'node:test'
import assert from 'node:assert/strict'
import {
  createParticles,
  particleOffset,
  advanceParticle,
} from './footer-particles.ts'

test('particle samples occupy only the visible text mask', () => {
  const rgba = new Uint8ClampedArray(12 * 8 * 4)
  rgba[(2 * 12 + 2) * 4 + 3] = 255
  rgba[(6 * 12 + 10) * 4 + 3] = 255
  const points = createParticles(rgba, 12, 8, 4)
  assert.deepEqual(
    points.map(({ homeX, homeY }) => [homeX, homeY]),
    [
      [2, 2],
      [10, 6],
    ],
  )
})

test('a local pointer moves nearby pixels without disturbing distant ones', () => {
  assert.deepEqual(
    particleOffset(250, 250, { x: 0, y: 0, radius: 80, strength: 60 }),
    [0, 0],
  )
  const [x, y] = particleOffset(20, 0, { x: 0, y: 0, radius: 80, strength: 60 })
  assert.ok(x > 0 && x <= 60)
  assert.equal(y, 0)
})

test('pixels return to their original letter positions and settle', () => {
  const particle = {
    homeX: 45,
    homeY: 30,
    x: 165,
    y: -20,
    vx: 0,
    vy: 0,
    tone: 1,
  }
  let moving = true
  for (let i = 0; i < 180 && moving; i++)
    moving = advanceParticle(particle, null, 1)
  assert.equal(moving, false)
  assert.deepEqual(
    [particle.x, particle.y, particle.vx, particle.vy],
    [45, 30, 0, 0],
  )
})
