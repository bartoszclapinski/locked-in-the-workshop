import { describe, expect, it } from 'vitest';
import type { TvObject, TvPlayer } from '../../shared/game/tvView';
import type { Tile } from '../../shared/grid/tile';
import { NO_SLIDES, roomSlidesAfter, type RoomSlides } from './roomSlides';
import { SLIDE_MS, positionAt, type Slide } from './slide';

const view = (id: string, strongman: Tile | null, crate: Tile) => {
  const player: TvPlayer = {
    ...{ id: 'p1', name: 'Ola', elf: 'strongman', looking: false },
    ...{ connected: strongman !== null, tile: strongman },
  };
  const object: TvObject = { id: 'crate', look: 'crate', tiles: [crate], open: false };
  return { room: { id, cols: 8, rows: 6, tileWidth: 96 }, players: [player], objects: [object] };
};

/** Where the elf and the crate are drawn at this moment; `null` = not at all. */
const drawn = ({ elves, objects }: RoomSlides, now: number): (Tile | null)[] => {
  const place = (slide: Slide | undefined): Tile | null => (slide ? positionAt(slide, now) : null);
  return [place(elves.get('strongman')), place(objects.get('crate'))];
};

const [door, floor] = [
  { x: 6, y: 0 },
  { x: 3, y: 3 },
];
const standing = roomSlidesAfter(NO_SLIDES, view('cellar', door, floor), 1000);

describe('the slides of a room', () => {
  it('have nothing to slide in the first view', () => {
    expect(drawn(standing, 1000)).toEqual([door, floor]);
  });

  it('take elves and objects of the same room to their new tiles', () => {
    const moved = roomSlidesAfter(standing, view('cellar', { x: 6, y: 1 }, { x: 3, y: 2 }), 2000);
    expect(drawn(moved, 2000)).toEqual([door, floor]);
    expect(drawn(moved, 2000 + SLIDE_MS / 2)).toEqual([
      { x: 6, y: 0.5 },
      { x: 3, y: 2.5 },
    ]);
  });

  it('put everything at once on its tile in another room, also in the middle of a slide', () => {
    const moved = roomSlidesAfter(standing, view('cellar', { x: 6, y: 1 }, { x: 3, y: 2 }), 2000);
    for (const before of [standing, moved]) {
      const next = roomSlidesAfter(before, view('hall', { x: 3, y: 0 }, { x: 2, y: 3 }), 2010);
      for (const now of [2010, 2020, 5000]) {
        expect(drawn(next, now)).toEqual([
          { x: 3, y: 0 },
          { x: 2, y: 3 },
        ]);
      }
    }
  });

  it('have none for an absent elf', () => {
    expect(drawn(roomSlidesAfter(standing, view('cellar', null, floor), 2000), 2000)).toEqual([null, floor]);
    expect(drawn(roomSlidesAfter(standing, view('hall', null, floor), 2000), 2000)).toEqual([null, floor]);
  });
});
