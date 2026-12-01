/** The contest frontend supports these locales; legacy Astro keeps its own registry. */
export const languageOptions = [
  { code: 'en', name: 'English', direction: 'ltr' },
  { code: 'zh-CN', name: '简体中文', direction: 'ltr' },
  { code: 'ar', name: 'العربية', direction: 'rtl' },
  { code: 'kk', name: 'Қазақша', direction: 'ltr' },
] as const
export type Language = (typeof languageOptions)[number]['code']
export const defaultLanguage: Language = 'en'
export const languageStorageKey = 'contest-language'
export function isLanguage(value: string | null): value is Language {
  return languageOptions.some(({ code }) => code === value)
}
export function resolveLanguage(
  query: string | null,
  stored: string | null,
): Language {
  const candidate = query ?? stored
  return isLanguage(candidate) ? candidate : defaultLanguage
}
