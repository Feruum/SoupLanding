import type { Project } from './model'

export type HeroKind =
  'terminal' | 'layers' | 'workspace' | 'shield' | 'generic'
export type HeroStep = { label: string; detail: string }
export type HeroScene = { kind: HeroKind; title: string; steps: HeroStep[] }

export type EvidenceRow = {
  label: string
  value: string
  tone?: 'positive' | 'negative'
}
export type FeatureExample = {
  name: string
  title: string
  code?: string
  rows?: EvidenceRow[]
  note?: string
}
export type FeatureEvidence = {
  label: string
  detail?: string
  items: string[]
  badge?: 'STATUS'
  examples: FeatureExample[]
  source?: string
}

export type CliExample = {
  name: string
  args: string
  caption: string
  rows: [string, string][]
  lang?: string
}
export type LabData = {
  commandPrefix?: string
  commands?: CliExample[]
  policyStages?: {
    title: string
    requests: [string, string]
    rule: string
    note?: string
  }[]
  decisionLog?: { title: string; rows: EvidenceRow[]; note?: string }
  teach?: {
    title: string
    file: string
    rows: [string, string][]
    note?: string
  }
  check?: { title: string; rows: [string, string][]; note?: string }
  run?: { title: string; rows: [string, string][]; note?: string }
  workflow?: {
    label: string
    icon: 'terminal' | 'check' | 'chip'
    feature: string
  }[]
  migration?: {
    feature: string
    command: string
    inputs: string[]
    outputs: string[]
  }
  methodLabels?: string[]
}
export type PreviewData = {
  title: string
  code?: string
  rows?: { label: string; value: string }[]
  flow?: string[]
  showHighlights?: boolean
  note?: string
}

/** A specific demonstration is described by runtime data, never inferred from
 * project identity, links or text. */
export function heroScene(project: Project): HeroScene {
  return (
    project.showcase?.scene ?? {
      kind: 'generic',
      title: 'Project information',
      steps: [],
    }
  )
}

/** Decorative accent colours can follow the supplied category even when the
 * project has no configured demonstration. This does not enable a renderer. */
export function projectTone(project: Project): HeroKind {
  const kind = heroScene(project).kind
  if (kind !== 'generic') return kind
  switch (project.category) {
    case 'Developer tool':
      return 'terminal'
    case 'Research':
      return 'layers'
    case 'Desktop app':
      return 'workspace'
    case 'Security':
      return 'shield'
    default:
      return 'generic'
  }
}

/** A single presentation identity is shared by all product surfaces. */
const identityGlyphs = {
  terminal: 'terminal',
  layers: 'layers',
  workspace: 'monitor',
  shield: 'shield',
  generic: undefined,
} as const
export function projectIdentity(project: Project) {
  const tone = projectTone(project)
  return { tone, glyph: identityGlyphs[tone] }
}

/** A scene alone selects its style; a usable stage also needs its inputs. */
export function hasInteractiveHero(project: Project): boolean {
  const scene = heroScene(project)
  const lab = project.showcase?.lab
  switch (scene.kind) {
    case 'layers':
      return scene.steps.length > 0
    case 'terminal':
      return Boolean(lab?.commandPrefix && lab.commands?.length)
    case 'shield':
      return Boolean(
        lab?.policyStages?.length &&
        scene.steps.length ===
          lab.policyStages.length + (lab.decisionLog ? 1 : 0),
      )
    case 'workspace':
      return Boolean(
        scene.steps.length === 3 && lab?.teach && lab.check && lab.run,
      )
    default:
      return false
  }
}

/** Historic measurements may only decorate matching catalogue highlights. */
export function hasRecordedLayerMeasurement(project: Project): boolean {
  const measurement = project.showcase?.measurement
  return (
    heroScene(project).kind === 'layers' &&
    !!measurement &&
    project.highlights.length === measurement.expectedHighlights.length &&
    measurement.expectedHighlights.every(({ label, value }) =>
      project.highlights.some((h) => h.label === label && h.value === value),
    ) &&
    !!project.description?.includes(measurement.requiredVersionSubstring)
  )
}

function supportsSupplement(project: Project, title?: string) {
  if (!title) return true
  const measurement = project.showcase?.measurement
  if (measurement?.featureTitle === title)
    return hasRecordedLayerMeasurement(project)
  const condition = project.showcase?.featureConditions?.[title]
  if (!condition) return true
  return (
    (!condition.status || project.status === condition.status) &&
    (!condition.statusNote || project.status_note === condition.statusNote) &&
    (!condition.license || project.license === condition.license) &&
    (!condition.descriptionIncludes ||
      !!project.description?.includes(condition.descriptionIncludes))
  )
}

type FeatureSection = Project['features'][number]

/** Supplement supplied feature records without replacing or duplicating them. */
export function projectFeatureSections(project: Project): FeatureSection[] {
  return [
    ...project.features,
    ...(project.showcase?.featureSections ?? []).filter(
      (section) =>
        !project.features.some((feature) => feature.title === section.title) &&
        supportsSupplement(project, section.title),
    ),
  ]
}
export function featureEvidence(
  project: Project,
  title?: string,
): FeatureEvidence | undefined {
  const entries = project.showcase?.featureEvidence
  if (
    !title ||
    !entries ||
    !Object.hasOwn(entries, title) ||
    !supportsSupplement(project, title) ||
    !projectFeatureSections(project).some((section) => section.title === title)
  )
    return undefined
  const proof = entries[title]
  if (project.showcase?.measurement?.featureTitle !== title) return proof
  // Numeric values are taken from the currently supplied catalogue.
  const measurements = project.highlights.flatMap((h) =>
    h.value && h.label ? [{ label: h.label, value: h.value }] : [],
  )
  return {
    ...proof,
    examples: proof.examples.map((example, index) =>
      index === 0
        ? { ...example, rows: [...(example.rows ?? []), ...measurements] }
        : example,
    ),
  }
}
