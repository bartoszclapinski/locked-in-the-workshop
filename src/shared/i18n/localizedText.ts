import type { Language } from './language';

/** A player-facing text in `content/`, with both languages next to each other. */
export interface LocalizedText {
  readonly pl: string;
  readonly en: string;
}

const KEYS: readonly string[] = ['pl', 'en'] satisfies Language[];

/** `null` = a valid text, otherwise the reason why it is not. */
export function localizedTextProblem(value: unknown): string | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return 'must be an object with the texts "pl" and "en"';
  }
  const texts = new Map<string, unknown>(Object.entries(value));
  for (const key of KEYS) {
    if (!texts.has(key)) return `"${key}" is missing`;
    const text = texts.get(key);
    if (typeof text !== 'string') return `"${key}" is not a text`;
    if (text.trim() === '') return `"${key}" is empty`;
  }
  const extra = [...texts.keys()].find((key) => !KEYS.includes(key));
  return extra === undefined ? null : `"${extra}" is not a language of the game`;
}

export function localize(text: LocalizedText, language: Language): string {
  return text[language];
}
