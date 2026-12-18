export type Language = 'pl' | 'en';

/** The first players are a Polish family, so every screen starts in Polish. */
export const DEFAULT_LANGUAGE: Language = 'pl';

/** Anything that is not a known language gives the default one. */
export function parseLanguage(value: unknown): Language {
  return value === 'pl' || value === 'en' ? value : DEFAULT_LANGUAGE;
}

export function otherLanguage(language: Language): Language {
  return language === 'pl' ? 'en' : 'pl';
}
