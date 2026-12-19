import type { GridSize, Tile } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import type { ElfId } from '../lobby/elves';
import { hostOf, type LobbyState, type PlayerId } from '../lobby/lobby';
import type { ObjectLook } from '../rooms/objects';
import { roomNow, type PlacedObject } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import type { GameState } from './gameState';

export interface TvPlayer {
  readonly id: PlayerId;
  readonly name: string;
  readonly elf: ElfId;
  readonly connected: boolean;
  /** `null` exactly when the player is absent: the elf is not on the floor. */
  readonly tile: Tile | null;
  /** Whether a close-up is open on the phone; what it shows is private. Never for an absent player. */
  readonly looking: boolean;
}

/** The public part of a room. */
export interface TvRoom extends GridSize {
  readonly id: string;
  readonly tileWidth: number;
}

/** The public part of an object; its rules stay on the server. */
export interface TvObject {
  readonly id: string;
  readonly look: ObjectLook;
  /** Where it stands now. */
  readonly tiles: readonly Tile[];
  readonly open: boolean;
}

interface TvRoomParts {
  readonly room: TvRoom;
  /** In joining order. */
  readonly players: readonly TvPlayer[];
  readonly objects: readonly TvObject[];
}

/** Everything the TV shows after Start: the room, and after the end the room with the result. */
export type TvView =
  | ({ readonly scene: 'room' } & TvRoomParts)
  | ({
      readonly scene: 'roomDone';
      readonly title: LocalizedText;
      /** From Start to the end, rounded down. */
      readonly seconds: number;
      /** Who can play again; `null` when nobody is connected. */
      readonly hostId: PlayerId | null;
    } & TvRoomParts);

/** Picks the fields of the room and the objects one by one, so that nothing secret from its file gets to the TV. */
export function viewForTv(game: GameState, lobby: LobbyState, room: Room): TvView {
  const { id, cols, rows, tileWidth } = room;
  const parts: TvRoomParts = {
    room: { id, cols, rows, tileWidth },
    players: lobby.players.flatMap(({ id, name, elf, absentSince }): TvPlayer[] => {
      if (elf === null) return [];
      const tile = game.tiles[elf] ?? null;
      const looking = game.inspecting[id] !== undefined;
      return [{ id, name, elf, connected: absentSince === null, tile, looking }];
    }),
    objects: roomNow(room, game).objects.map(tvObject),
  };
  if (game.completed === null) return { scene: 'room', ...parts };
  const { title, durationMs } = game.completed;
  const seconds = Math.floor(durationMs / 1000);
  return { scene: 'roomDone', ...parts, title, seconds, hostId: hostOf(lobby)?.id ?? null };
}

function tvObject({ id, look, tiles, isOpen }: PlacedObject): TvObject {
  return { id, look, tiles, open: isOpen };
}
