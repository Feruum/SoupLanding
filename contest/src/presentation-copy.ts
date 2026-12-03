import type { Language } from './locale-settings'
import type { Project } from './model'
import { catalogueSummary, statusLabel } from './model.ts'
import summaries from './compact-summaries.json' with { type: 'json' }

export type PresentationDictionary = Readonly<Record<string, readonly string[]>>
export type CatalogueMode = 'strict' | 'expanded'
const compact: Readonly<Record<string, string>> = summaries
const indexes = { 'zh-CN': 0, ar: 1, kk: 2 } as const

const loaded: Partial<Record<CatalogueMode, PresentationDictionary>> = {}
const loading: Partial<Record<CatalogueMode, Promise<PresentationDictionary>>> =
  {}

/** Strict readers load interface labels only; the expanded catalogue can also
 * translate its known supplied copy. */
export function loadPresentationDictionary(
  mode: CatalogueMode = 'expanded',
): Promise<PresentationDictionary> {
  if (loaded[mode]) return Promise.resolve(loaded[mode])
  if (!loading[mode]) {
    const labels = import('./interface-translations.json', {
      with: { type: 'json' },
    })
    const dictionary =
      mode === 'strict'
        ? labels.then(({ default: dictionary }) => dictionary)
        : Promise.all([
            labels,
            import('./presentation-translations.json', {
              with: { type: 'json' },
            }),
          ]).then(([labels, copy]) => ({ ...labels.default, ...copy.default }))
    loading[mode] = dictionary
      .then((value) => (loaded[mode] = value))
      .catch((error) => {
        delete loading[mode]
        throw error
      })
  }
  return loading[mode]
}

export const currentPresentationDictionary = (mode: CatalogueMode) =>
  loaded[mode]

/** Supplied values are authoritative in the strict contest catalogue, even
 * when their wording coincides with an interface label. */
export function dataPresentationDictionary(
  mode: CatalogueMode,
  dictionary?: PresentationDictionary,
): PresentationDictionary | undefined {
  return mode === 'expanded' ? dictionary : undefined
}

export function presentationStatus(
  status: string,
  language: Language,
  mode: CatalogueMode,
  dictionary?: PresentationDictionary,
) {
  const label = statusLabel(status)
  return presentationText(
    label,
    language,
    label !== status
      ? dictionary
      : dataPresentationDictionary(mode, dictionary),
  )
}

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
