import type { Project } from './model'

export type GuideStep = {
  id: string
  title: string
  description: string
  file?: string
  code?: string
  note?: string
  extra?: { file: string; code: string }
  navLabel?: string
  sceneLabel?: string
}

/** Quickstart chapters are authored alongside the catalogue, not inferred from
 * its identity or public links. */
export function cliGuide(project: Project): GuideStep[] {
  return (project.showcase?.quickstart ?? []).map((step) =>
    step.id === 'install' && project.install && step.file
      ? {
          ...step,
          code: [project.install, step.code].filter(Boolean).join('\n'),
        }
      : step,
  )
}

/** Map chapter identity to the illustration, so insertion or reordering cannot
 * move training or evaluation to the wrong station. */
export function journeySceneStation(
  id: string,
): 'input' | 'compute' | 'output' {
  if (id === 'train') return 'compute'
  if (id === 'check' || id === 'adapter') return 'output'
  return 'input'
}

export function activeJourneyStep(
  tops: readonly number[],
  anchor: number,
): number {
  let active = 0
  for (let index = 0; index < tops.length; index++) {
    if (tops[index] <= anchor) active = index
  }
  return active
}

export type Recipe = {
  name: string
  model: string
  size: string
  quantization: string
  description: string
  task: string
  anchor: string
  available: boolean
}

const entities: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#x27;': "'",
  '&#39;': "'",
  '&nbsp;': ' ',
}
const cellText = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#x27|#39|nbsp);/g, (match) => entities[match])
    .trim()

/** Read only the known five-column recipe tables in our saved, local docs.
 * The summary/changes tables and prose are not recipes. No HTML is rendered. */
export function parseRecipeCatalog(
  blocks: readonly { kind: string; html?: string }[],
): Recipe[] {
  const content = blocks
    .filter((block) => block.kind === 'html')
    .map((block) => block.html ?? '')
    .join('')
  const headings = [...content.matchAll(/<h2 id="([^"]+)">([\s\S]*?)<\/h2>/g)]
  const recipes = new Map<string, Recipe>()
  headings.forEach((heading, index) => {
    const anchor = heading[1]
    const task = cellText(heading[2]).split(':')[0]
    const section = content.slice(
      heading.index! + heading[0].length,
      headings[index + 1]?.index ?? content.length,
    )
    for (const table of section.matchAll(/<table>([\s\S]*?)<\/table>/g)) {
      const headers = [...table[1].matchAll(/<th>([\s\S]*?)<\/th>/g)].map(
        (match) => cellText(match[1]),
      )
      if (
        headers.join('|') !== 'Recipe|Base model|Size|Quantization|What it is'
      )
        continue
      for (const row of table[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
        const cells = [...row[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(
          (match) => cellText(match[1]),
        )
        if (cells.length !== 5) continue
        const [name, model, size, quantization, description] = cells
        if (!/^[a-z0-9][a-z0-9._-]*$/i.test(name) || recipes.has(name)) continue
        recipes.set(name, {
          name,
          model,
          size,
          quantization,
          description,
          task,
          anchor,
          available: !/^Unavailable\b/i.test(description),
        })
      }
    }
  })
  return [...recipes.values()]
}

export function filterRecipes(
  recipes: readonly Recipe[],
  query: string,
  task: string,
): Recipe[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean)
  return recipes.filter((recipe) => {
    if (task && recipe.task !== task) return false
    const haystack = [
      recipe.name,
      recipe.model,
      recipe.task,
      recipe.size,
      recipe.quantization,
      recipe.description,
    ]
      .join(' ')
      .toLowerCase()
    return terms.every((term) => haystack.includes(term))
  })
}
