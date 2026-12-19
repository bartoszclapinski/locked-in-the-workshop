import { isInside, type Tile } from '../grid/tile';
import { isBlocked } from '../rooms/objects';
import type { Room } from '../rooms/room';
import type { GameState } from './gameState';

/** Whether an elf can stand on the tile; `tiles` are the elves on the floor. */
export function isFree(tiles: GameState['tiles'], room: Room, { x, y }: Tile): boolean {
  if (!isInside({ x, y }, room) || isBlocked(room.objects, { x, y })) return false;
  return !Object.values(tiles).some((tile) => tile.x === x && tile.y === y);
}

/**
 * The wanted tile, or the free one closest to it: by the number of steps in an empty room, then the smallest `y`, then
 * the smallest `x`. There always is one, because every elf has its own starting tile, never under an object.
 */
export function nearestFreeTile(tiles: GameState['tiles'], room: Room, wanted: Tile): Tile {
  let nearest: Tile | null = null;
  let shortest = Infinity;
  for (let y = 0; y < room.rows; y++) {
    for (let x = 0; x < room.cols; x++) {
      const distance = Math.abs(x - wanted.x) + Math.abs(y - wanted.y);
      if (distance >= shortest || !isFree(tiles, room, { x, y })) continue;
      nearest = { x, y };
      shortest = distance;
    }
  }
  if (nearest === null) throw new Error(`no free tile in the room ${room.id}`);
  return nearest;
}
