import type { HeroStep } from './product-hero'

/** Illustration only: one reusable GPU slot holds at most one selected layer. */
export function memoryResidency(
  steps: readonly HeroStep[],
  selected: string | null,
) {
  const ram = steps.map((step, index) => {
    const id = `layer-${index}`
    return {
      id,
      index,
      label: `Layer ${step.label}`,
      resident: id === selected,
    }
  })
  return { ram, vram: ram.find((layer) => layer.resident) }
}

export function toggleLayer(
  steps: readonly HeroStep[],
  selected: string | null,
  id: string,
) {
  if (!memoryResidency(steps, null).ram.some((layer) => layer.id === id))
    return selected
  return selected === id ? null : id
}
