import { DIRECTIONS, neighbour } from '../grid/direction';
import type { Tile } from '../grid/tile';
import type { ElfId } from '../lobby/elves';
import type { PlayerId } from '../lobby/lobby';
import type { RoomItem } from '../rooms/items';
import { hasTile, type ItemPlace } from '../rooms/objects';
import { roomNow } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import { isFree, nearestTile } from './floor';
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

/**
 * The items of the elves that leave the floor fall, one after the other in the order of the file. `game` still has the
 * tiles of these elves. The same object when nothing falls.
 */
export function withItemsDropped(game: GameState, room: Room, isLeaving: (elf: ElfId) => boolean): GameState {
  return room.items.reduce((state, { id }) => {
    const spot = state.items[id];
    if (spot === undefined || !('elf' in spot) || !isLeaving(spot.elf)) return state;
    const from = state.tiles[spot.elf];
    if (from === undefined) return state;
    return { ...state, items: { ...state.items, [id]: { tile: landingTile(state, room, from) } } };
  }, game);
}

/**
 * The first tile where an item can lie, step by step from the tile of the elf, so that an elf can walk there. When a
 * crate shuts off a corner without such a tile, the nearest one in the room. There always is one: at Start the tiles of
 * the 6 elves are neither blocked nor under a plate or an item, and no push changes the number of those that are.
 */
function landingTile(game: GameState, room: Room, from: Tile): Tile {
  const now = roomNow(room, game);
  const canWalkTo = (tile: Tile): boolean => isFree({}, now, tile);
  const queue = [from];
  for (const tile of queue) {
    if (canLieOn(game, room, tile)) return tile;
    const next = DIRECTIONS.map((dir) => neighbour(tile, dir));
    queue.push(...next.filter((one) => canWalkTo(one) && !hasTile(queue, one)));
  }
  return nearestTile(now, from, (tile) => canWalkTo(tile) && canLieOn(game, room, tile));
}
