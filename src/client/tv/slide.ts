import type { Tile } from '../../shared/grid/tile';

/** With the frame the slide waits for, an elf or an object stands on its tile at most 150 ms after the view. */
export const SLIDE_MS = 130;

/** The way of one elf or object to its current tile; `from` may have fractions. */
export interface Slide {
  readonly from: Tile;
  readonly to: Tile;
  /** In milliseconds. */
  readonly startedAt: number;
}

/** By the elf, or by the id of the object. */
export type Slides<K> = ReadonlyMap<K, Slide>;

/**
 * The slides after a new view with these places. Something new stands on its tile at once, and what has moved goes
 * straight to the newest tile from where it is now. Without a tile, like an elf of an absent player, it has none. The
 * others keep the same object, so their time does not start again.
 */
export function slidesAfter<K>(
  slides: Slides<K>,
  places: readonly (readonly [K, Tile | null])[],
  now: number,
): Slides<K> {
  return new Map(
    places.flatMap(([key, tile]): [K, Slide][] => {
      if (tile === null) return [];
      const slide = slides.get(key);
      if (!slide) return [[key, { from: tile, to: tile, startedAt: now }]];
      if (slide.to.x === tile.x && slide.to.y === tile.y) return [[key, slide]];
      return [[key, { from: positionAt(slide, now), to: tile, startedAt: now }]];
    }),
  );
}

/** Exactly `to` from the end of the slide on. */
export function positionAt({ from, to, startedAt }: Slide, now: number): Tile {
  const part = Math.max(0, (now - startedAt) / SLIDE_MS);
  if (part >= 1) return to;
  return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
}
