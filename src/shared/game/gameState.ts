import type { Tile } from '../grid/tile';
import type { ElfId } from '../lobby/elves';
import type { LobbyState } from '../lobby/lobby';
import type { Room } from '../rooms/room';

/** What happens in the room. Names are in the lobby, the size of the room in its file. */
export interface GameState {
  readonly roomId: string;
  /** Only elves in the game. */
  readonly tiles: Readonly<Partial<Record<ElfId, Tile>>>;
}

/**
 * The game that belongs to the lobby after its change: none before Start, the starting tiles at Start, and without
 * the elf of a player who left. The same object when nothing changed.
 */
export function gameAfterLobbyChange(
  game: GameState | null,
  lobby: LobbyState,
  room: Room,
): GameState | null {
  if (!lobby.started) return null;
  const elves = lobby.players.flatMap(({ elf }) => (elf === null ? [] : [elf]));
  if (game === null) return { roomId: room.id, tiles: tilesOf(elves, room.startTiles) };
  if (elves.length === Object.keys(game.tiles).length) return game;
  return { ...game, tiles: tilesOf(elves, game.tiles) };
}

function tilesOf(elves: readonly ElfId[], tiles: GameState['tiles']): GameState['tiles'] {
  return Object.fromEntries(elves.map((elf) => [elf, tiles[elf]]));
}
