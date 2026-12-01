import type { ParticleMotion } from '../../src/soup/motion/particle-motion.ts'
export {
  advanceParticle,
  particleOffset,
} from '../../src/soup/motion/particle-motion.ts'
export type {
  ParticleMotion,
  ParticlePointer,
} from '../../src/soup/motion/particle-motion.ts'

export type FooterParticle = ParticleMotion & { tone: number }

export function createParticles(
  rgba: Uint8ClampedArray,
  width: number,
  height: number,
  spacing: number,
): FooterParticle[] {
  const points: FooterParticle[] = []
  for (let y = Math.floor(spacing / 2); y < height; y += spacing) {
    for (let x = Math.floor(spacing / 2); x < width; x += spacing) {
      if (rgba[(y * width + x) * 4 + 3] < 128) continue
      const hash = ((x * 73856093) ^ (y * 19349663)) >>> 0
      const tone = hash % 10 < 3 ? 0 : hash % 10 < 8 ? 1 : 2
      points.push({ homeX: x, homeY: y, x, y, vx: 0, vy: 0, tone })
    }
  }
  return points
}
