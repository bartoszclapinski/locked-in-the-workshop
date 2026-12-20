import type { Tile } from '../grid/tile';
import type { ElfId } from '../lobby/elves';
import type { PlayerId } from '../lobby/lobby';
import type { RoomItem } from '../rooms/items';
import { hasTile, type ItemPlace } from '../rooms/objects';
import type { Room } from '../rooms/room';
import type { GameState } from './gameState';

/** On the floor, in the hands of an elf, or in its place as the `nth` item that came there, from 0. */
export type ItemSpot =
  { readonly tile: Tile } | { readonly elf: ElfId } | { readonly object: string; readonly nth: number };

/** For so long after picking up or putting down, the same player cannot do the opposite: children tap twice. */
export const DOUBLE_TAP_MS = 500;

export function itemsAtStart({ items }: Room): GameState['items'] {
  return Object.fromEntries(items.map(({ id, tile }) => [id, { tile }]));
}

/** The item that lies on the tile. */
export function itemOn(game: GameState, room: Room, tile: Tile): RoomItem | null {
  return findItem(game, room, (spot) => 'tile' in spot && hasTile([spot.tile], tile));
}

/** The item in the hands of the elf. */
export function itemOf(game: GameState, room: Room, elf: ElfId): RoomItem | null {
  return findItem(game, room, (spot) => 'elf' in spot && spot.elf === elf);
}

function findItem({ items }: GameState, room: Room, isThere: (spot: ItemSpot) => boolean): RoomItem | null {
  return (
    room.items.find(({ id }) => {
      const spot = items[id];
      return spot !== undefined && isThere(spot);
    }) ?? null
  );
}

/** No pressure plate and no other item; an elf may stand there. */
export function canLieOn(game: GameState, room: Room, tile: Tile): boolean {
  return !room.plates.some(({ tiles }) => hasTile(tiles, tile)) && itemOn(game, room, tile) === null;
}

/** How many of its items the object already has. */
export function itemsIn({ items }: GameState, objectId: string): number {
  return Object.values(items).filter((spot) => 'object' in spot && spot.object === objectId).length;
}

/** The place refuses wrong items, so their number is enough. */
export function isComplete(game: GameState, objectId: string, place: ItemPlace): boolean {
  return itemsIn(game, objectId) === place.items.length;
}

/** The player has just moved the item there with the hands. */
export function withItemMoved(
  game: GameState,
  id: PlayerId,
  item: RoomItem,
  spot: ItemSpot,
  now: number,
): GameState {
  return {
    ...game,
    items: { ...game.items, [item.id]: spot },
    handsUsedAt: { ...game.handsUsedAt, [id]: now },
  };
}

export function isDoubleTap({ handsUsedAt }: GameState, id: PlayerId, now: number): boolean {
  const last = handsUsedAt[id];
  return last !== undefined && now - last < DOUBLE_TAP_MS;
}
