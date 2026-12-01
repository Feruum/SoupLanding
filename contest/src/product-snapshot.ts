import type { Project } from './model'
import { hasInteractiveHero, heroScene } from './product-hero.ts'
import { memoryResidency } from './memory-stream.ts'

/** One immediately readable example per workflow, derived from the runtime data. */
export function productSnapshot(project: Project) {
  const scene = heroScene(project)
  if (!hasInteractiveHero(project)) return undefined
  if (scene.kind === 'layers') {
    // Show a representative active layer, never a measured number of model layers.
    const state = memoryResidency(
      scene.steps,
      `layer-${Math.min(2, scene.steps.length - 1)}`,
    )
    return state.vram
      ? {
          kind: 'layers' as const,
          title: scene.title,
          layers: state.ram,
          active: state.vram,
        }
      : undefined
  }
  const lab = project.showcase?.lab
  if (scene.kind === 'shield' && lab?.policyStages?.length) {
    return {
      kind: 'shield' as const,
      title: scene.title,
      stages: lab.policyStages.map((stage, index) => ({
        label: scene.steps[index]?.label ?? stage.title,
        allowed: stage.requests[0],
        blocked: stage.requests[1],
        rule: stage.rule,
      })),
    }
  }
  if (scene.kind === 'workspace' && lab?.teach && lab.check && lab.run) {
    const teach = lab.teach.rows[0],
      check = lab.check.rows[0]
    if (!teach || !check || !lab.run.rows.length) return undefined
    return {
      kind: 'workspace' as const,
      title: scene.title,
      labels: scene.steps.map((step) => step.label),
      file: lab.teach.file,
      teachRows: lab.teach.rows.slice(0, 3),
      check,
      run: lab.run.rows,
    }
  }
  return undefined
}
