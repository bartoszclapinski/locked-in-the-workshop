import { isInside, type Tile } from '../grid/tile';
import { isBlocked, type PlacedRoom } from '../rooms/placedRoom';
import type { GameState } from './gameState';

/** Whether an elf can stand on the tile; `tiles` are the elves on the floor. */
export function isFree(tiles: GameState['tiles'], room: PlacedRoom, { x, y }: Tile): boolean {
  if (!isInside({ x, y }, room) || isBlocked(room.objects, { x, y })) return false;
  return !Object.values(tiles).some((tile) => tile.x === x && tile.y === y);
}

/**
 * The wanted tile, or the free one closest to it: by the number of steps in an empty room, then the smallest `y`, then
 * the smallest `x`. There always is one: at Start every elf has its own tile, never under an object, and moving an
 * object does not change the number of blocked tiles.
 */
export function nearestFreeTile(tiles: GameState['tiles'], room: PlacedRoom, wanted: Tile): Tile {
  return nearestTile(room, wanted, (tile) => isFree(tiles, room, tile));
}

/** The wanted tile, or the one closest to it that fits, in the same order. Throws when there is none. */
export function nearestTile(room: PlacedRoom, wanted: Tile, fits: (tile: Tile) => boolean): Tile {
  let nearest: Tile | null = null;
  let shortest = Infinity;
  for (let y = 0; y < room.rows; y++) {
    for (let x = 0; x < room.cols; x++) {
      const distance = Math.abs(x - wanted.x) + Math.abs(y - wanted.y);
      if (distance >= shortest || !fits({ x, y })) continue;
      nearest = { x, y };
      shortest = distance;
    }
  }
  if (nearest === null) throw new Error(`no free tile in the room ${room.id}`);
  return nearest;
}
