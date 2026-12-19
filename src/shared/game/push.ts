import { DIRECTIONS, neighbour } from '../grid/direction';
import type { Tile } from '../grid/tile';
import type { LobbyState } from '../lobby/lobby';
import { hasTile } from '../rooms/objects';
import { canUse, roomNow } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import { isFree } from './floor';
import { keepCloseUps, type GameState } from './gameState';

/**
 * Moves the object one tile away from the elf on the tile `by`, and closes the close-ups it makes impossible.
 * `null` = the way is blocked. Nothing can be pushed onto a plate, or it could never be held again.
 */
export function pushObject(
  game: GameState,
  by: Tile,
  objectId: string,
  lobby: LobbyState,
  room: Room,
): GameState | null {
  const now = roomNow(room, game);
  // The parser lets a rule push only an object on one tile.
  const from = now.objects.find(({ id }) => id === objectId)?.tiles[0];
  const dir = DIRECTIONS.find((other) => {
    const { x, y } = neighbour(by, other);
    return x === from?.x && y === from.y;
  });
  if (from === undefined || dir === undefined) return null;
  const to = neighbour(from, dir);
  if (!isFree(game.tiles, now, to) || room.plates.some(({ tiles }) => hasTile(tiles, to))) return null;
  const pushed = { ...game, movedTiles: { ...game.movedTiles, [objectId]: to } };
  return withoutUnreachable(pushed, lobby, room);
}

/** Closes the close-up of every player whose elf can no longer use the object from its tile. */
function withoutUnreachable(game: GameState, { players }: LobbyState, room: Room): GameState {
  const { objects } = roomNow(room, game);
  return keepCloseUps(game, (id, objectId) => {
    const elf = players.find((player) => player.id === id)?.elf ?? null;
    const tile = elf === null ? undefined : game.tiles[elf];
    const object = objects.find((other) => other.id === objectId);
    return tile !== undefined && object !== undefined && canUse(object, tile);
  });
}
