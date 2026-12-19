import type { TvPlayer } from '../../shared/game/tvView';
import type { Tile } from '../../shared/grid/tile';
import type { ElfId } from '../../shared/lobby/elves';

/** With the frame the slide waits for, an elf stands on its tile at most 150 ms after the view. */
export const SLIDE_MS = 130;

/** The way of one elf to its current tile; `from` may have fractions. */
export interface Slide {
  readonly from: Tile;
  readonly to: Tile;
  /** In milliseconds. */
  readonly startedAt: number;
}

export type Slides = ReadonlyMap<ElfId, Slide>;

/**
 * The slides after a new view. A new elf stands on its tile at once, and one that has moved goes straight to the newest
 * tile from where it is now. An elf of an absent player has none. The others keep the same object, so their time does not
 * start again.
 */
export function slidesAfter(slides: Slides, players: readonly TvPlayer[], now: number): Slides {
  return new Map(
    players.flatMap(({ elf, tile }): [ElfId, Slide][] => {
      if (tile === null) return [];
      const slide = slides.get(elf);
      if (!slide) return [[elf, { from: tile, to: tile, startedAt: now }]];
      if (slide.to.x === tile.x && slide.to.y === tile.y) return [[elf, slide]];
      return [[elf, { from: positionAt(slide, now), to: tile, startedAt: now }]];
    }),
  );
}

/** Exactly `to` from the end of the slide on. */
export function positionAt({ from, to, startedAt }: Slide, now: number): Tile {
  const part = Math.max(0, (now - startedAt) / SLIDE_MS);
  if (part >= 1) return to;
  return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part };
}
