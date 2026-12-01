import type { Language } from './locale-settings'
import type { Project } from './model'
import { catalogueSummary } from './model.ts'
import summaries from './compact-summaries.json' with { type: 'json' }

export type PresentationDictionary = Readonly<Record<string, readonly string[]>>
const compact: Readonly<Record<string, string>> = summaries
const indexes = { 'zh-CN': 0, ar: 1, kk: 2 } as const

let loaded: PresentationDictionary | undefined
let loading: Promise<PresentationDictionary> | undefined

/** Only alternative-language readers pay for the additional marketing copy. */
export function loadPresentationDictionary(): Promise<PresentationDictionary> {
  if (loaded) return Promise.resolve(loaded)
  if (!loading) {
    loading = import('./presentation-translations.json', {
      with: { type: 'json' },
    })
      .then(({ default: dictionary }) => (loaded = dictionary))
      .catch((error) => {
        loading = undefined
        throw error
      })
  }
  return loading
}

export const currentPresentationDictionary = () => loaded

/** Translate exact source phrases only. Unknown replacement data stays authoritative. */
export function presentationText(
  value: string,
  language: Language,
  dictionary?: PresentationDictionary,
): string {
  if (language === 'en' || !dictionary || !Object.hasOwn(dictionary, value))
    return value
  return dictionary[value]?.[indexes[language]] ?? value
}

export function hasCompactPresentation(project: Project): boolean {
  const source = catalogueSummary(project)
  return Boolean(project.showcase && source && Object.hasOwn(compact, source))
}

export function cataloguePresentation(
  project: Project,
  language: Language,
  short = false,
  dictionary?: PresentationDictionary,
): string | undefined {
  const source = catalogueSummary(project)
  if (!source) return undefined
  const text =
    short && hasCompactPresentation(project) ? compact[source] : source
  return presentationText(text, language, dictionary)
}
