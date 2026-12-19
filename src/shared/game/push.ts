import { DIRECTIONS, neighbour } from '../grid/direction';
import type { Tile } from '../grid/tile';
import { roomNow } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import { isFree } from './floor';
import type { GameState } from './gameState';

/** Moves the object one tile away from the elf on the tile `by`. `null` = the way is blocked. */
export function pushObject(game: GameState, by: Tile, objectId: string, room: Room): GameState | null {
  const now = roomNow(room, game.movedTiles);
  // The parser lets a rule push only an object on one tile.
  const from = now.objects.find(({ id }) => id === objectId)?.tiles[0];
  const dir = DIRECTIONS.find((other) => {
    const { x, y } = neighbour(by, other);
    return x === from?.x && y === from.y;
  });
  if (from === undefined || dir === undefined) return null;
  const to = neighbour(from, dir);
  if (!isFree(game.tiles, now, to)) return null;
  return { ...game, movedTiles: { ...game.movedTiles, [objectId]: to } };
}
