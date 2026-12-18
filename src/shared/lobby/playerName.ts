export const MAX_NAME_LENGTH = 12;

/** The name as shown to everyone, or `null` when it breaks the rules (`badName`). */
export function normalizePlayerName(input: string): string | null {
  const composed = input.normalize('NFC');
  // Checked before the whitespace: `\s` also matches control characters such as tab and newline.
  if (/[\p{Cc}\p{Cs}]/u.test(composed)) return null;
  const name = composed.replace(/\s+/gu, ' ').trim();
  const hasVisibleCharacter = /[^\p{C}\p{Z}\p{M}]/u.test(name);
  if (!hasVisibleCharacter || [...name].length > MAX_NAME_LENGTH) return null;
  return name;
}

/** Adds the lowest free number when the name is taken (ignoring case): `'ola'` → `'ola 2'`. */
export function uniquePlayerName(name: string, taken: readonly string[]): string {
  const used = new Set(taken.map((other) => other.toLowerCase()));
  let candidate = name;
  for (let n = 2; used.has(candidate.toLowerCase()); n++) candidate = `${name} ${n}`;
  return candidate;
}
