import type { ElfId } from '../../shared/lobby/elves';
import { lanternTile } from './darkness';
import type { RoomView } from './roomView';
import { slidesAfter, type Slide, type Slides } from './slide';

/** The ways of everything that can move in one room. */
export interface RoomSlides {
  /** `null` = nothing has been drawn yet. */
  readonly roomId: string | null;
  readonly elves: Slides<ElfId>;
  readonly objects: Slides<string>;
  /** Of the lantern, also in the hands of an elf: both start in the same view and move together. `null` = there is none. */
  readonly light: Slide | null;
}

export const NO_SLIDES: RoomSlides = { roomId: null, elves: new Map(), objects: new Map(), light: null };

type ViewWithPlaces = Pick<RoomView, 'room' | 'players' | 'objects'> & Partial<Pick<RoomView, 'items'>>;

const LIGHT = 'light';

/**
 * The slides after a new view. In another room everything stands on its tile at once: the same elf was somewhere else,
 * and the same id is another object there.
 */
export function roomSlidesAfter(
  slides: RoomSlides,
  { room, players, objects, items = [] }: ViewWithPlaces,
  now: number,
): RoomSlides {
  const before = slides.roomId === room.id ? slides : NO_SLIDES;
  const elfPlaces = players.map(({ elf, tile }) => [elf, tile] as const);
  const objectPlaces = objects.map(({ id, tiles }) => [id, tiles[0] ?? null] as const);
  const lightBefore: Slides<string> = new Map(before.light === null ? [] : [[LIGHT, before.light]]);
  const lightPlace = [LIGHT, lanternTile({ players, items })] as const;
  return {
    roomId: room.id,
    elves: slidesAfter(before.elves, elfPlaces, now),
    objects: slidesAfter(before.objects, objectPlaces, now),
    light: slidesAfter(lightBefore, [lightPlace], now).get(LIGHT) ?? null,
  };
}
