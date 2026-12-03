/** Optional runtime showcases. A malformed block cannot change core catalogue facts. */
import docsSlugs from './docs-slugs.json' with { type: 'json' }
import type { Feature, Project } from './model'
import type { GuideStep } from './cli-journey'
import type {
  HeroKind,
  HeroScene,
  FeatureEvidence,
  FeatureExample,
  LabData,
  PreviewData,
} from './product-hero'
import type { PlatformExample } from './home-story'
import type {
  PopularitySnapshot,
  DownloadMetric,
  RepositoryMetric,
} from './popularity'
import type { PixelIconName } from '../../src/soup/PixelIcon'

declare const __LOCAL_IMAGES__: string[]

export type DetailStoryData = {
  kind: HeroKind
  title: string
  text: string
  secondaryTitle: string
  secondaryText: string
}
export type MeasurementData = {
  expectedHighlights: { label: string; value: string }[]
  requiredVersionSubstring: string
  featureTitle: string
  scope: string
  context?: string
}
export type FeatureConditionData = {
  status?: string
  statusNote?: string
  license?: string
  descriptionIncludes?: string
}
export type QuickstartIntroData = {
  title: string
  description: string
  prerequisites: string[]
  source: string
  archiveLabel: string
}
export type ProjectShowcaseData = {
  scene?: HeroScene
  detailStory?: DetailStoryData
  featureSections?: Feature[]
  featureEvidence?: Record<string, FeatureEvidence>
  featureConditions?: Record<string, FeatureConditionData>
  lab?: LabData
  preview?: PreviewData
  quickstart?: GuideStep[]
  quickstartIntro?: QuickstartIntroData
  measurement?: MeasurementData
  primaryProjectId?: string
  primaryLinkLabel?: string
  guideSlug?: string
}
export type HomeModuleData = {
  projectId: string
  kind: Exclude<HeroKind, 'generic'>
  action: string
  purpose?: string
  audience?: string
  color: string
  icon: 'terminal' | 'layers' | 'monitor' | 'shield'
}
export type PlatformNodeData = {
  id: 'examples' | 'config' | 'model' | 'adapter'
  title: string
  file: string
  icon: 'file' | 'terminal' | 'chip' | 'layers'
  color: string
}
export type HomeShowcaseData = {
  modules: HomeModuleData[]
  platformProjectId?: string
  platformExamples?: PlatformExample[]
  workflowTitle?: string
  workflowCaption?: string
  workflowInputs?: string[]
  workflowOutputs?: string[]
  platformTitle?: string
  platformDescription?: string
  platformSubtitle?: string
  platformConnectTitle?: string
  platformConnectDescription?: string
  platformLocalTitle?: string
  platformLocalDescription?: string
  platformTerminalTitle?: string
  platformTerminalDescription?: string
  platformNodes?: PlatformNodeData[]
  platformTechs?: { icon: PixelIconName; label: string }[]
}
export type Person = {
  name: string
  role: string
  note?: string
  commits?: number
  avatar?: string
  links: { label: string; url: string }[]
  source?: string
}
export type TeamShowcaseData = {
  founders: Person[]
  contributors: Person[]
  contributorsSource?: string
  contributorsRetrieved?: string
  description: string
  join?: {
    title: string
    description: string
    contributeUrl?: string
    cardTitles?: string[]
    cardDescriptions?: string[]
  }
}
export type ArchiveDescriptor = {
  projectId: string
  version: string
  retrieved: string
  sourceUrl: string
  slugs: string[]
}
export type SiteShowcaseData = {
  version: 1
  home?: HomeShowcaseData
  team?: TeamShowcaseData
  about?: { title?: string; mission?: string; description?: string }
  archive?: ArchiveDescriptor
  popularity?: PopularitySnapshot
  decorations?: { world: boolean }
}
export type ShowcaseData = SiteShowcaseData
export type NormalizedShowcaseData = SiteShowcaseData & {
  projects: Record<string, ProjectShowcaseData>
}

type Value = Record<string, unknown>
const record = (x: unknown): Value =>
  x && typeof x === 'object' && !Array.isArray(x) ? (x as Value) : {}
const text = (x: unknown): string | undefined =>
  typeof x === 'string' && x.trim() ? x : undefined
const bool = (x: unknown) => (typeof x === 'boolean' ? x : undefined)
const nonnegative = (x: unknown) =>
  typeof x === 'number' && Number.isFinite(x) && x >= 0 ? x : undefined
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : [])
const entries = <T>(x: unknown, parse: (v: unknown) => T | undefined): T[] =>
  list(x).flatMap((v) => {
    const value = parse(v)
    return value === undefined ? [] : [value]
  })
const strings = (x: unknown) => entries(x, text)
const optionalList = <T>(x: T[]): T[] | undefined => (x.length ? x : undefined)
function choice<T extends string>(
  x: unknown,
  choices: readonly T[],
): T | undefined {
  return choices.find((v) => v === x)
}
function needed<K extends string>(
  v: Value,
  keys: readonly K[],
): Record<K, string> | undefined {
  const pairs = keys.map((k) => [k, text(v[k])] as const)
  return pairs.every(([, value]) => value !== undefined)
    ? (Object.fromEntries(pairs) as Record<K, string>)
    : undefined
}
function optional<K extends string>(
  v: Value,
  keys: readonly K[],
): Partial<Record<K, string>> {
  return Object.fromEntries(
    keys.flatMap((k) => (text(v[k]) ? [[k, text(v[k])]] : [])),
  ) as Partial<Record<K, string>>
}
function selected<T>(value: T): T | undefined {
  return Object.values(value as object).some((v) => v !== undefined)
    ? value
    : undefined
}
function dictionary<T>(
  x: unknown,
  parse: (v: unknown) => T | undefined,
): Record<string, T> | undefined {
  const pairs = Object.entries(record(x)).flatMap(([key, raw]) => {
    const value = parse(raw)
    return text(key) && value !== undefined ? [[key, value] as const] : []
  })
  return pairs.length ? Object.fromEntries(pairs) : undefined
}
function webUrl(x: unknown): string | undefined {
  const value = text(x)
  if (!value || !/^https?:\/\/[^/]/i.test(value.trim())) return undefined
  try {
    const url = new URL(value)
    return ['http:', 'https:'].includes(url.protocol) ? value : undefined
  } catch {
    return undefined
  }
}
const date = (x: unknown) => {
  const value = text(x)
  return value && Number.isFinite(Date.parse(value)) ? value : undefined
}
const color = (x: unknown) =>
  typeof x === 'string' && /^#[a-f0-9]{6}$/i.test(x) ? x : undefined
function unique<T>(items: T[], key: (value: T) => string) {
  const seen = new Set<string>()
  return items.filter((item) => {
    const id = key(item)
    if (seen.has(id)) return false
    seen.add(id)
    return true
  })
}
const kinds = ['terminal', 'layers', 'workspace', 'shield', 'generic'] as const
const tone = (x: unknown) => choice(x, ['positive', 'negative'] as const)
function normalizeScene(x: unknown): HeroScene | undefined {
  const v = record(x),
    kind = choice(v.kind, kinds),
    title = text(v.title)
  if (!kind || !title || !Array.isArray(v.steps)) return undefined
  const steps = unique(
    entries(v.steps, (item) => needed(record(item), ['label', 'detail'])),
    (step) => step.label,
  )
  if ((kind === 'shield' || kind === 'workspace') && steps.length !== 3)
    return undefined
  return { kind, title, steps }
}
function evidenceRows(x: unknown) {
  return entries(x, (item) => {
    const v = record(item),
      fields = needed(v, ['label', 'value'])
    return fields && { ...fields, tone: tone(v.tone) }
  })
}
function example(x: unknown): FeatureExample | undefined {
  const v = record(x),
    fields = needed(v, ['name', 'title'])
  if (!fields) return undefined
  const code = text(v.code),
    rows = optionalList(evidenceRows(v.rows))
  return code || rows
    ? { ...fields, code, rows, note: text(v.note) }
    : undefined
}
function evidence(x: unknown): FeatureEvidence | undefined {
  const v = record(x),
    fields = needed(v, ['label'])
  const examples = unique(entries(v.examples, example), (item) => item.name)
  return fields && examples.length
    ? {
        ...fields,
        detail: text(v.detail),
        items: strings(v.items),
        badge: choice(v.badge, ['STATUS'] as const),
        examples,
        source: webUrl(v.source),
      }
    : undefined
}
function pair(x: unknown): [string, string] | undefined {
  if (!Array.isArray(x) || x.length !== 2) return undefined
  const first = text(x[0]),
    second = text(x[1])
  return first && second ? [first, second] : undefined
}
function table(
  x: unknown,
  withFile: false,
): { title: string; note?: string; rows: [string, string][] } | undefined
function table(
  x: unknown,
  withFile: true,
):
  | { title: string; note?: string; rows: [string, string][]; file: string }
  | undefined
function table(
  x: unknown,
  withFile: boolean,
):
  | { title: string; note?: string; rows: [string, string][]; file?: string }
  | undefined {
  const v = record(x),
    fields = needed(v, ['title']),
    rows = optionalList(entries(v.rows, pair))
  if (!fields || !rows) return undefined
  const file = text(v.file)
  return withFile
    ? file
      ? { ...fields, rows, file, note: text(v.note) }
      : undefined
    : { ...fields, rows, note: text(v.note) }
}
function normalizeLab(x: unknown): LabData | undefined {
  const v = record(x),
    log = record(v.decisionLog),
    logFields = needed(log, ['title']),
    logRows = optionalList(evidenceRows(log.rows))
  const migration = record(v.migration),
    migrationFields = needed(migration, ['feature', 'command']),
    inputs = strings(migration.inputs),
    outputs = strings(migration.outputs)
  const commands = unique(
    entries(v.commands, (item) => {
      const itemRecord = record(item),
        fields = needed(itemRecord, ['name', 'args', 'caption']),
        rows = optionalList(entries(itemRecord.rows, pair))
      return fields && rows
        ? { ...fields, rows, lang: text(itemRecord.lang) }
        : undefined
    }),
    (c) => c.name,
  )
  const policyStages = entries(v.policyStages, (item) => {
    const r = record(item),
      fields = needed(r, ['title', 'rule']),
      requests = pair(r.requests)
    return fields && requests
      ? { ...fields, requests, note: text(r.note) }
      : undefined
  })
  return selected({
    commandPrefix: text(v.commandPrefix),
    commands: optionalList(commands),
    policyStages: policyStages.length === 2 ? policyStages : undefined,
    decisionLog:
      logFields && logRows
        ? { ...logFields, rows: logRows, note: text(log.note) }
        : undefined,
    teach: table(v.teach, true),
    check: table(v.check, false),
    run: table(v.run, false),
    workflow: optionalList(
      entries(v.workflow, (item) => {
        const r = record(item),
          fields = needed(r, ['label', 'feature']),
          icon = choice(r.icon, ['terminal', 'check', 'chip'] as const)
        return fields && icon ? { ...fields, icon } : undefined
      }),
    ),
    migration:
      migrationFields && inputs.length && outputs.length
        ? { ...migrationFields, inputs, outputs }
        : undefined,
    methodLabels: optionalList(strings(v.methodLabels)),
  })
}
function normalizePreview(x: unknown): PreviewData | undefined {
  const v = record(x),
    title = text(v.title)
  return title
    ? {
        title,
        code: text(v.code),
        rows: optionalList(
          entries(v.rows, (item) => needed(record(item), ['label', 'value'])),
        ),
        flow: optionalList(strings(v.flow)),
        showHighlights: bool(v.showHighlights),
        note: text(v.note),
      }
    : undefined
}
function normalizeGuide(x: unknown): GuideStep | undefined {
  const v = record(x),
    fields = needed(v, ['id', 'title', 'description'])
  if (!fields || !/^[a-z0-9-]+$/.test(fields.id)) return undefined
  const file = text(v.file),
    code = text(v.code)
  if (Boolean(file) !== Boolean(code)) return undefined
  return {
    ...fields,
    file,
    code,
    extra: needed(record(v.extra), ['file', 'code']),
    ...optional(v, ['navLabel', 'sceneLabel', 'note']),
  }
}
function normalizeProject(
  value: unknown,
  ids: ReadonlySet<string>,
): ProjectShowcaseData | undefined {
  const v = record(value),
    scene = normalizeScene(v.scene),
    story = record(v.detailStory),
    storyFields = needed(story, [
      'title',
      'text',
      'secondaryTitle',
      'secondaryText',
    ])
  const intro = record(v.quickstartIntro),
    introFields = needed(intro, ['title', 'description', 'archiveLabel']),
    source = webUrl(intro.source)
  const measure = record(v.measurement),
    measureFields = needed(measure, [
      'featureTitle',
      'scope',
      'requiredVersionSubstring',
    ]),
    expectedHighlights = entries(measure.expectedHighlights, (item) =>
      needed(record(item), ['label', 'value']),
    )
  const primaryProjectId = text(v.primaryProjectId)
  return selected({
    scene,
    detailStory:
      scene &&
      storyFields &&
      (story.kind === undefined || story.kind === scene.kind)
        ? { kind: scene.kind, ...storyFields }
        : undefined,
    featureSections: optionalList(
      entries(v.featureSections, (item) => {
        const title = text(record(item).title),
          textValue = text(record(item).text)
        return title || textValue ? { title, text: textValue } : undefined
      }),
    ),
    featureEvidence: dictionary(v.featureEvidence, evidence),
    featureConditions: dictionary(v.featureConditions, (item) =>
      selected(
        optional(record(item), [
          'status',
          'statusNote',
          'license',
          'descriptionIncludes',
        ]),
      ),
    ),
    lab: normalizeLab(v.lab),
    preview: normalizePreview(v.preview),
    quickstart: optionalList(
      unique(entries(v.quickstart, normalizeGuide), (step) => step.id),
    ),
    quickstartIntro:
      introFields && source
        ? {
            ...introFields,
            source,
            prerequisites: strings(intro.prerequisites),
          }
        : undefined,
    measurement:
      measureFields && expectedHighlights.length
        ? {
            ...measureFields,
            expectedHighlights,
            context: text(measure.context),
          }
        : undefined,
    primaryProjectId:
      primaryProjectId && ids.has(primaryProjectId)
        ? primaryProjectId
        : undefined,
    primaryLinkLabel: text(v.primaryLinkLabel),
    guideSlug:
      v.guideSlug === 'soup-zero-guide' ? 'soup-zero-guide' : undefined,
  })
}
const icons = [
  'github',
  'discord',
  'telegram',
  'youtube',
  'linkedin',
  'x',
  'arrowRight',
  'arrowUpRight',
  'arrowDown',
  'copy',
  'check',
  'close',
  'menu',
  'globe',
  'theme',
  'code',
  'chat',
  'file',
  'layers',
  'chip',
  'shield',
  'terminal',
  'data',
  'play',
  'pause',
  'monitor',
  'users',
  'network',
  'bowl',
] as const
function normalizeHome(
  x: unknown,
  ids: ReadonlySet<string>,
): HomeShowcaseData | undefined {
  const v = record(x),
    configuredModules = unique(
      entries(v.modules, (item) => {
        const r = record(item),
          fields = needed(r, ['projectId', 'action'])
        const kind = choice(r.kind, [
            'terminal',
            'layers',
            'workspace',
            'shield',
          ] as const),
          icon = choice(r.icon, [
            'terminal',
            'layers',
            'monitor',
            'shield',
          ] as const)
        const ink = color(r.color)
        return fields && ids.has(fields.projectId) && kind && icon && ink
          ? {
              ...fields,
              ...optional(r, ['purpose', 'audience']),
              kind,
              icon,
              color: ink,
            }
          : undefined
      }),
      (entry) => entry.projectId,
    )
  const modules = unique(configuredModules, (entry) => entry.kind)
  const projectId = text(v.platformProjectId),
    platformProjectId = projectId && ids.has(projectId) ? projectId : undefined
  const platformExamples = unique(
    entries(v.platformExamples, (item) => {
      const r = record(item),
        fields = needed(r, ['label', 'filename', 'code'])
      const id = choice(r.id, ['install', 'config', 'train'] as const),
        language = choice(r.language, ['shell', 'yaml'] as const)
      return fields && id && language ? { ...fields, id, language } : undefined
    }),
    (entry) => entry.id,
  )
  if (!modules.length && !platformProjectId) return undefined
  return {
    modules,
    platformProjectId,
    platformExamples: platformProjectId
      ? optionalList(platformExamples)
      : undefined,
    ...optional(v, [
      'workflowTitle',
      'workflowCaption',
      'platformTitle',
      'platformDescription',
      'platformSubtitle',
      'platformConnectTitle',
      'platformConnectDescription',
      'platformLocalTitle',
      'platformLocalDescription',
      'platformTerminalTitle',
      'platformTerminalDescription',
    ]),
    workflowInputs: optionalList(strings(v.workflowInputs)),
    workflowOutputs: optionalList(strings(v.workflowOutputs)),
    platformTechs: optionalList(
      entries(v.platformTechs, (item) => {
        const r = record(item),
          label = text(r.label),
          icon = choice(r.icon, icons)
        return label && icon ? { label, icon } : undefined
      }),
    ),
    platformNodes: optionalList(
      unique(
        entries(v.platformNodes, (item) => {
          const r = record(item),
            fields = needed(r, ['title', 'file']),
            id = choice(r.id, [
              'examples',
              'config',
              'model',
              'adapter',
            ] as const),
            icon = choice(r.icon, [
              'file',
              'terminal',
              'chip',
              'layers',
            ] as const),
            ink = color(r.color)
          return fields && id && icon && ink
            ? { ...fields, id, icon, color: ink }
            : undefined
        }),
        (entry) => entry.id,
      ),
    ),
  }
}
function normalizePerson(
  x: unknown,
  local: readonly string[],
): Person | undefined {
  const v = record(x),
    fields = needed(v, ['name', 'role']),
    note = text(v.note),
    commits = nonnegative(v.commits),
    avatar = text(v.avatar)
  if (!fields || (!note && !commits)) return undefined
  return {
    ...fields,
    note,
    commits,
    avatar:
      avatar && local.includes('images/team/' + avatar + '.webp')
        ? avatar
        : undefined,
    source: webUrl(v.source),
    links: entries(v.links, (item) => {
      const r = record(item),
        label = text(r.label),
        url = webUrl(r.url)
      return label && url ? { label, url } : undefined
    }),
  }
}
function normalizeTeam(
  x: unknown,
  local: readonly string[],
): TeamShowcaseData | undefined {
  const v = record(x),
    description = text(v.description)
  const founders = entries(v.founders, (item) => normalizePerson(item, local)),
    contributors = entries(v.contributors, (item) =>
      normalizePerson(item, local),
    )
  const join = record(v.join),
    joinFields = needed(join, ['title', 'description'])
  if (!description || (!founders.length && !contributors.length && !joinFields))
    return undefined
  return {
    description,
    founders,
    contributors,
    contributorsSource: webUrl(v.contributorsSource),
    contributorsRetrieved: date(v.contributorsRetrieved),
    join: joinFields && {
      ...joinFields,
      contributeUrl: webUrl(join.contributeUrl),
      cardTitles: optionalList(strings(join.cardTitles)),
      cardDescriptions: optionalList(strings(join.cardDescriptions)),
    },
  }
}
function normalizeArchive(
  x: unknown,
  ids: ReadonlySet<string>,
): ArchiveDescriptor | undefined {
  const v = record(x),
    fields = needed(v, ['projectId', 'version']),
    retrieved = date(v.retrieved),
    sourceUrl = webUrl(v.sourceUrl)
  const known = new Set(docsSlugs),
    slugs = [...new Set(strings(v.slugs).filter((slug) => known.has(slug)))]
  return fields &&
    ids.has(fields.projectId) &&
    retrieved &&
    sourceUrl &&
    slugs.length
    ? { ...fields, retrieved, sourceUrl, slugs }
    : undefined
}
function normalizePopularity(x: unknown): PopularitySnapshot | undefined {
  const v = record(x),
    retrievedAt = date(v.retrievedAt)
  if (!retrievedAt) return undefined
  const downloads = entries<DownloadMetric>(v.downloads, (item) => {
    const r = record(item),
      url = webUrl(r.url),
      source = webUrl(r.source),
      weekly = nonnegative(r.weekly),
      monthly = nonnegative(r.monthly)
    const points = unique(
      entries(r.points, (point) => {
        const p = record(point),
          d = date(p.date),
          n = nonnegative(p.downloads)
        return d && /^\d{4}-\d{2}-\d{2}$/.test(d) && n !== undefined
          ? { date: d, downloads: n }
          : undefined
      }),
      (entry) => entry.date,
    ).sort((a, b) => a.date.localeCompare(b.date))
    return url &&
      source &&
      weekly !== undefined &&
      monthly !== undefined &&
      points.length
      ? { url, source, weekly, monthly, points }
      : undefined
  })
  const repositories = entries<RepositoryMetric>(v.repositories, (item) => {
    const r = record(item),
      url = webUrl(r.url),
      source = webUrl(r.source),
      stars = nonnegative(r.stars),
      forks = nonnegative(r.forks)
    return url && source && stars !== undefined && forks !== undefined
      ? { url, source, stars, forks, contributors: nonnegative(r.contributors) }
      : undefined
  })
  return downloads.length || repositories.length
    ? { retrievedAt, downloads, repositories }
    : undefined
}

/** Accept only the current catalogue IDs and shipped archive/image resources. */
export function normalizeShowcaseData(
  input: unknown,
  projects: readonly Pick<Project, 'id'>[],
  local: readonly string[] = typeof __LOCAL_IMAGES__ === 'undefined'
    ? []
    : __LOCAL_IMAGES__,
): NormalizedShowcaseData | undefined {
  const v = record(input)
  if (v.version !== 1) return undefined
  const ids = new Set(projects.map((p) => p.id))
  const extraProjects = record(v.projects)
  const normalizedProjects = Object.fromEntries(
    [...ids].flatMap((id) => {
      if (!Object.hasOwn(extraProjects, id)) return []
      const value = normalizeProject(extraProjects[id], ids)
      return value ? [[id, value]] : []
    }),
  )
  const world = bool(record(v.decorations).world)
  return {
    version: 1,
    projects: normalizedProjects,
    home: normalizeHome(v.home, ids),
    team: normalizeTeam(v.team, local),
    about: selected(
      optional(record(v.about), ['title', 'mission', 'description']),
    ),
    archive: normalizeArchive(v.archive, ids),
    popularity: normalizePopularity(v.popularity),
    decorations: world === undefined ? undefined : { world },
  }
}
