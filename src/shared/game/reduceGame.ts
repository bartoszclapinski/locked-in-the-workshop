import { neighbour, type Direction } from '../grid/direction';
import { isInside, type Tile } from '../grid/tile';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import type { Room } from '../rooms/room';
import type { GameState } from './gameState';

/** What a player can do in the room. */
export type GameAction = { t: 'move'; dir: Direction };

export type GameResult =
  /** The same state object when nothing changed. */
  { ok: true; state: GameState } | { ok: false; code: 'notAllowed' };

/** `game` is `null` before Start, `id` is `undefined` for a phone that has not joined. */
export function reduceGame(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId | undefined,
  action: GameAction,
  room: Room,
): GameResult {
  const elf = lobby.players.find((player) => player.id === id)?.elf ?? null;
  const tile = elf === null ? undefined : game?.tiles[elf];
  if (game === null || elf === null || tile === undefined) return { ok: false, code: 'notAllowed' };
  const target = neighbour(tile, action.dir);
  if (!isFree(game, room, target)) return { ok: true, state: game };
  return { ok: true, state: { ...game, tiles: { ...game.tiles, [elf]: target } } };
}

/** Whether an elf can enter the tile. */
function isFree(game: GameState, room: Room, { x, y }: Tile): boolean {
  return isInside({ x, y }, room) && !Object.values(game.tiles).some((tile) => tile.x === x && tile.y === y);
}
