export type ParticleMotion = {
  homeX: number
  homeY: number
  x: number
  y: number
  vx: number
  vy: number
}

export type ParticlePointer = {
  x: number
  y: number
  radius: number
  strength: number
}

export function particleOffset(
  x: number,
  y: number,
  pointer: ParticlePointer | null,
): [number, number] {
  if (!pointer) return [0, 0]
  const dx = x - pointer.x
  const dy = y - pointer.y
  const distance = Math.hypot(dx, dy)
  if (distance >= pointer.radius) return [0, 0]
  const force = (1 - distance / pointer.radius) ** 1.5 * pointer.strength
  return distance > 0.001
    ? [(dx / distance) * force, (dy / distance) * force]
    : [force, 0]
}

/** A damped spring that can be retargeted without resetting its velocity. */
export function advanceParticle(
  particle: ParticleMotion,
  pointer: ParticlePointer | null,
  dt: number,
) {
  const [dx, dy] = particleOffset(particle.homeX, particle.homeY, pointer)
  const targetX = particle.homeX + dx
  const targetY = particle.homeY + dy
  const damping = 0.77 ** dt
  particle.vx = (particle.vx + (targetX - particle.x) * 0.085 * dt) * damping
  particle.vy = (particle.vy + (targetY - particle.y) * 0.085 * dt) * damping
  particle.x += particle.vx * dt
  particle.y += particle.vy * dt
  if (
    Math.abs(targetX - particle.x) +
      Math.abs(targetY - particle.y) +
      Math.abs(particle.vx) +
      Math.abs(particle.vy) <
    0.15
  ) {
    particle.x = targetX
    particle.y = targetY
    particle.vx = 0
    particle.vy = 0
    return false
  }
  return true
}
