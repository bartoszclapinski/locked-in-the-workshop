/**
 * Fits a name into `maxWidth`: first a smaller size, then "…". A number at the end ("Ola 2") always stays,
 * because it tells two players apart.
 */
export function fitName(
  name: string,
  maxWidth: number,
  /** Biggest first. */
  sizes: readonly number[],
  measure: (text: string, size: number) => number,
): { text: string; size: number } {
  for (const size of sizes) {
    if (measure(name, size) <= maxWidth) return { text: name, size };
  }
  const smallest = sizes.at(-1) ?? 0;
  const suffix = / \d+$/.exec(name)?.[0] ?? '';
  const letters = [...name.slice(0, name.length - suffix.length)];
  let text: string;
  do {
    letters.pop();
    text = `${letters.join('').trimEnd()}…${suffix}`;
  } while (letters.length > 0 && measure(text, smallest) > maxWidth);
  return { text, size: smallest };
}
