import type { GridSize, Tile } from '../grid/tile';
import type { ElfId } from '../lobby/elves';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import type { Room } from '../rooms/room';
import type { GameState } from './gameState';

export interface TvPlayer {
  readonly id: PlayerId;
  readonly name: string;
  readonly elf: ElfId;
  readonly connected: boolean;
  /** `null` exactly when the player is absent: the elf is not on the floor. */
  readonly tile: Tile | null;
}

/** The public part of a room. */
export interface TvRoom extends GridSize {
  readonly id: string;
  readonly tileWidth: number;
}

/** Everything the TV shows after Start. */
export interface TvView {
  readonly scene: 'room';
  readonly room: TvRoom;
  /** In joining order. */
  readonly players: readonly TvPlayer[];
}

/** Picks the fields of the room one by one, so that nothing secret from its file gets to the TV. */
export function viewForTv(game: GameState, lobby: LobbyState, room: Room): TvView {
  const { id, cols, rows, tileWidth } = room;
  return {
    scene: 'room',
    room: { id, cols, rows, tileWidth },
    players: lobby.players.flatMap(({ id, name, elf, absentSince }) =>
      elf === null ? [] : [{ id, name, elf, connected: absentSince === null, tile: game.tiles[elf] ?? null }],
    ),
  };
}
