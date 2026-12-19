import type { Tile } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import type { ElfId } from '../lobby/elves';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import type { Room } from '../rooms/room';
import { nearestFreeTile } from './floor';

type ElfTiles = Partial<Record<ElfId, Tile>>;

/** A short private message after Action. */
export interface Toast {
  /** Counts the messages of this player, so that two identical ones in a row differ. */
  readonly number: number;
  /** From the room file, or the code of the text that is the same in every room. */
  readonly text: LocalizedText | 'nothingHere';
}

/** What happens in the room. Names are in the lobby, the size of the room in its file. */
export interface GameState {
  readonly roomId: string;
  /** Only elves on the floor. */
  readonly tiles: Readonly<ElfTiles>;
  /** Where the elves of absent players stood; these tiles are free to enter. */
  readonly absentTiles: Readonly<ElfTiles>;
  /** Set by the rules of the objects; they stay until the game ends. */
  readonly flags: readonly string[];
  /** The last message of every connected player who has got one. */
  readonly toasts: Readonly<Record<PlayerId, Toast>>;
}

/**
 * The game that belongs to the lobby after its change: none before Start, and the starting tiles at Start. The elf of
 * an absent player leaves the floor and returns to its tile or the nearest free one, the elf of an ended seat is gone,
 * and the others stay where they are. A player who is away loses the last message. The same object when nothing changed.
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

  if (game === null) return { roomId: room.id, tiles, absentTiles, flags: [], toasts: {} };
  const toasts = toastsOfConnected(game.toasts, lobby);
  const isSame =
    sameTiles(game.tiles, tiles) && sameTiles(game.absentTiles, absentTiles) && toasts === game.toasts;
  return isSame ? game : { ...game, tiles, absentTiles, toasts };
}

/** For a player who comes back although the loss of the connection was not noticed. The same object without a message. */
export function withoutToast(game: GameState | null, id: PlayerId): GameState | null {
  if (game === null || game.toasts[id] === undefined) return game;
  const others = Object.entries(game.toasts).filter(([other]) => other !== id);
  return { ...game, toasts: Object.fromEntries(others) };
}

/** The same object when nobody loses a message. */
function toastsOfConnected(toasts: GameState['toasts'], { players }: LobbyState): GameState['toasts'] {
  const isConnected = (id: PlayerId): boolean =>
    players.some((player) => player.id === id && player.absentSince === null);
  const all = Object.entries(toasts);
  const kept = all.filter(([id]) => isConnected(id));
  return kept.length === all.length ? toasts : Object.fromEntries(kept);
}

/** Tiles that did not change are the same objects. */
function sameTiles(a: GameState['tiles'], b: GameState['tiles']): boolean {
  const elves = Object.keys(a) as ElfId[];
  return elves.length === Object.keys(b).length && elves.every((elf) => a[elf] === b[elf]);
}
