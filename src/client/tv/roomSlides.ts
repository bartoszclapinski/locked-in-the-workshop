import type { ElfId } from '../../shared/lobby/elves';
import type { RoomView } from './roomView';
import { slidesAfter, type Slides } from './slide';

/** The ways of everything that can move in one room. */
export interface RoomSlides {
  /** `null` = nothing has been drawn yet. */
  readonly roomId: string | null;
  readonly elves: Slides<ElfId>;
  readonly objects: Slides<string>;
}

export const NO_SLIDES: RoomSlides = { roomId: null, elves: new Map(), objects: new Map() };

/**
 * The slides after a new view. In another room everything stands on its tile at once: the same elf was somewhere else,
 * and the same id is another object there.
 */
export function roomSlidesAfter(
  slides: RoomSlides,
  { room, players, objects }: Pick<RoomView, 'room' | 'players' | 'objects'>,
  now: number,
): RoomSlides {
  const before = slides.roomId === room.id ? slides : NO_SLIDES;
  const elfPlaces = players.map(({ elf, tile }) => [elf, tile] as const);
  const objectPlaces = objects.map(({ id, tiles }) => [id, tiles[0] ?? null] as const);
  return {
    roomId: room.id,
    elves: slidesAfter(before.elves, elfPlaces, now),
    objects: slidesAfter(before.objects, objectPlaces, now),
  };
}
