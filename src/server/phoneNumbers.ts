/** The smallest phone number (1, 2, 3…) not used by a connected phone. */
export function lowestFreeNumber(used: ReadonlySet<number>): number {
  let n = 1;
  while (used.has(n)) n++;
  return n;
}
