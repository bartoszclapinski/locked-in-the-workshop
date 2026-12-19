/** From the easiest one; the names are in the clients' `strings.ts`. */
export const LEVELS = ['easy', 'normal', 'hard'] as const;

/** The difficulty of the whole adventure. */
export type Level = (typeof LEVELS)[number];

export function isLevel(value: unknown): value is Level {
  return (LEVELS as readonly unknown[]).includes(value);
}
