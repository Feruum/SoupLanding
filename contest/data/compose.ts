import { readFileSync } from 'node:fs'

type JsonObject = Record<string, unknown>
const object = (value: unknown): JsonObject =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : {}
const read = (path: string): unknown =>
  JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'))

/** Compose a new runtime input; never modify the supplied catalogue or its entries. */
export function composeShowcaseSite(
  base: unknown,
  extras: unknown,
): JsonObject {
  const core = object(base)
  if (!Array.isArray(core.projects) || !object(core.company).name)
    throw new Error('Missing original catalogue')
  const config = object(extras)
  if (config.version !== 1) return { ...core }
  const ids = new Set(core.projects.map((project) => object(project).id))
  const projects = Object.fromEntries(
    Object.entries(object(config.projects)).filter(([id]) => ids.has(id)),
  )
  const showcase = {
    version: 1,
    ...Object.fromEntries(
      ['home', 'team', 'about', 'archive', 'popularity', 'decorations'].flatMap(
        (key) => (Object.hasOwn(config, key) ? [[key, config[key]]] : []),
      ),
    ),
    projects,
  }
  return { ...core, showcase }
}

/** Read refreshed local inputs on demand for dev requests and production builds. */
export function readShowcaseSite(): string {
  const base = read('../public/site.json')
  const config = object(read('./showcase-extras.json'))
  const projects = read('./showcase-projects.json')
  const extras: JsonObject = { ...config, projects }
  const team = object(config.team)
  if (team.contributors === true) {
    const ranking = object(read('./contributors.snapshot.json'))
    if (
      !Array.isArray(ranking.contributors) ||
      ranking.contributors.length !== 40
    )
      throw new Error('Expected a snapshot of 40 GitHub contributors')
    extras.team = {
      ...team,
      contributorsSource: ranking.source,
      contributorsRetrieved: ranking.retrieved,
      contributors: ranking.contributors.map((entry) => {
        const { login, commits } = object(entry)
        if (
          typeof login !== 'string' ||
          !/^[a-z\d][a-z\d-]{0,38}$/i.test(login) ||
          typeof commits !== 'number' ||
          !Number.isSafeInteger(commits) ||
          commits <= 0
        )
          throw new Error('Invalid contributor snapshot entry')
        return {
          name: login,
          role: 'Open-source contributor',
          commits,
          links: [{ label: 'GitHub', url: `https://github.com/${login}` }],
        }
      }),
    }
  }
  if (config.popularity === true)
    extras.popularity = read('../src/popularity.snapshot.json')
  else delete extras.popularity
  if (config.archive && typeof config.archive === 'object') {
    const manifest = object(read('../../src/soup/docs/manifest.json'))
    const documents = Array.isArray(manifest.documents)
      ? manifest.documents
      : []
    extras.archive = {
      ...object(config.archive),
      retrieved: manifest.retrieved,
      slugs: [
        ...new Set(
          documents
            .map((doc) => object(doc).slug)
            .filter((slug) => typeof slug === 'string'),
        ),
      ],
    }
  }
  const archive = object(extras.archive)
  if (
    typeof archive.projectId === 'string' &&
    typeof archive.version === 'string' &&
    typeof archive.retrieved === 'string'
  ) {
    const project = object(object(projects)[archive.projectId])
    const intro = object(project.quickstartIntro)
    if (Object.keys(intro).length) {
      project.quickstartIntro = {
        ...intro,
        archiveLabel: `Archived guide · v${archive.version}`,
      }
    }
    const home = object(extras.home)
    if (
      home.platformProjectId === archive.projectId &&
      typeof home.platformDescription === 'string'
    )
      home.platformDescription = `${home.platformDescription} · archived reference v${archive.version}`
  }
  return JSON.stringify(composeShowcaseSite(base, extras), null, 2) + '\n'
}
