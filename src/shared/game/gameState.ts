import type { Tile } from '../grid/tile';
import type { ElfId } from '../lobby/elves';
import type { LobbyState } from '../lobby/lobby';
import type { Room } from '../rooms/room';
import { nearestFreeTile } from './floor';

type ElfTiles = Partial<Record<ElfId, Tile>>;

/** What happens in the room. Names are in the lobby, the size of the room in its file. */
export interface GameState {
  readonly roomId: string;
  /** Only elves on the floor. */
  readonly tiles: Readonly<ElfTiles>;
  /** Where the elves of absent players stood; these tiles are free to enter. */
  readonly absentTiles: Readonly<ElfTiles>;
}

/**
 * The game that belongs to the lobby after its change: none before Start, and the starting tiles at Start. The elf of
 * an absent player leaves the floor and returns to its tile or the nearest free one, the elf of an ended seat is gone,
 * and the others stay where they are. The same object when nothing changed.
 */
export function gameAfterLobbyChange(
  game: GameState | null,
  lobby: LobbyState,
  room: Room,
): GameState | null {
  if (!lobby.started) return null;
  const onFloor: GameState['tiles'] = game?.tiles ?? room.startTiles;
  const tiles: ElfTiles = {};
  const absentTiles: ElfTiles = {};
  const returning: [ElfId, Tile][] = [];
  for (const { elf, absentSince } of lobby.players) {
    if (elf === null) continue;
    const tile = onFloor[elf];
    const lastTile = tile ?? game?.absentTiles[elf] ?? room.startTiles[elf];
    if (absentSince !== null) absentTiles[elf] = lastTile;
    else if (tile !== undefined) tiles[elf] = tile;
    else returning.push([elf, lastTile]);
  }
  // Only now, when all the elves that stay have their tiles.
  for (const [elf, lastTile] of returning) tiles[elf] = nearestFreeTile(tiles, room, lastTile);

  if (game !== null && sameTiles(game.tiles, tiles) && sameTiles(game.absentTiles, absentTiles)) return game;
  return { roomId: room.id, tiles, absentTiles };
}

/** Tiles that did not change are the same objects. */
function sameTiles(a: GameState['tiles'], b: GameState['tiles']): boolean {
  const elves = Object.keys(a) as ElfId[];
  return elves.length === Object.keys(b).length && elves.every((elf) => a[elf] === b[elf]);
}
