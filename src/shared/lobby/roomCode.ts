/** Random source returning a number in [0, 1); passed in so the logic stays testable. */
export type Rng = () => number;

/** Upper case, no surrounding spaces, no diacritics: `' mróz '` → `'MROZ'`. */
export function normalizeRoomCode(input: string): string {
  return (
    input
      .trim()
      .toUpperCase()
      // Unicode does not decompose Ł into a letter and a mark, so it needs its own rule.
      .replaceAll('Ł', 'L')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
  );
}

export function sameRoomCode(a: string, b: string): boolean {
  return normalizeRoomCode(a) === normalizeRoomCode(b);
}

/** Validates the content file; throws an `Error` that says what is wrong. */
export function parseRoomCodes(data: unknown): string[] {
  if (!Array.isArray(data) || data.length === 0) {
    throw new Error('The room code list must be a non-empty array.');
  }
  const seen = new Set<string>();
  return data.map((entry: unknown) => {
    const code = typeof entry === 'string' ? entry.normalize('NFC') : '';
    const plain = normalizeRoomCode(code);
    if (!/^\p{Lu}{4}$/u.test(code) || !/^[A-Z]{4}$/.test(plain)) {
      throw new Error(`Room code ${JSON.stringify(entry)} must be 4 upper-case Polish letters.`);
    }
    if (seen.has(plain)) throw new Error(`Room code ${code} repeats another one (diacritics are ignored).`);
    seen.add(plain);
    return code;
  });
}

export function pickRoomCode(codes: readonly string[], rng: Rng): string {
  const code = codes[Math.floor(rng() * codes.length)];
  if (code === undefined) throw new Error('No room code to pick from.');
  return code;
}

/** The code of the saved game while it is on the list, otherwise a drawn one. */
export function chooseRoomCode(codes: readonly string[], saved: string | null, rng: Rng): string {
  return saved !== null && codes.includes(saved) ? saved : pickRoomCode(codes, rng);
}
