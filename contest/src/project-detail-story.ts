import type { Project } from './model'
import {
  hasRecordedLayerMeasurement,
  projectFeatureSections,
} from './product-hero.ts'

export function projectDetailStory(project: Project) {
  return project.showcase?.detailStory
}

/** A historical memory comparison only applies to the matching supplied run. */
export function layerMemoryMeasurement(project: Project) {
  if (!hasRecordedLayerMeasurement(project)) return undefined
  const measurement = project.showcase!.measurement!
  // The descriptor's first two matching highlights describe peak and capacity;
  // the third, when supplied, describes throughput.
  const [peak, device, speed] = measurement.expectedHighlights
  if (!peak?.value || !device?.value) return undefined
  const parseGB = (value: string) => {
    const match = value.match(/^(\d+(?:\.\d+)?)\s*GB$/i)
    return match ? Number(match[1]) : NaN
  }
  const used = parseGB(peak.value)
  const total = parseGB(device.value)
  if (!(used > 0 && total >= used)) return undefined
  return {
    peak: peak.value,
    capacity: device.value,
    speed: speed?.value,
    fraction: used / total,
    scope: measurement.scope,
  }
}

/** The compact grid uses supplied measurements first, otherwise supplied features. */
export function projectContentCells(project: Project) {
  if (project.highlights.length) {
    return project.highlights.map(({ value, label }) => ({
      kind: 'measurement' as const,
      value,
      title: undefined,
      text: label,
    }))
  }
  return project.features.map(({ title, text }) => ({
    kind: 'feature' as const,
    title,
    text,
    value: undefined,
  }))
}

/** Resolve a jump only when that feature is present in the rendered detail list. */
export function projectFeatureTarget(project: Project, title: string) {
  const index = projectFeatureSections(project).findIndex(
    (feature) => feature.title === title,
  )
  return index >= 0 ? `feature-${index}` : undefined
}
