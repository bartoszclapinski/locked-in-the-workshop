import type { Tile } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import type { ElfId } from '../lobby/elves';
import type { LobbyState, PlayerId } from '../lobby/lobby';
import { roomNow, type MovedTiles } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import { nearestFreeTile } from './floor';
import { itemsAtStart, withItemsDropped, type ItemSpot } from './items';
import { settlePlates, type PlatesInUse } from './plates';

type ElfTiles = Partial<Record<ElfId, Tile>>;

/** Messages that are the same in every room; their texts are on the phone. */
export const TOAST_CODES = [
  'nothingHere',
  /** Action does nothing here, but there is something to look at. */
  'tryMagnifier',
  /** There is nothing to look at from here. */
  'moveCloser',
  /** The item is in its place, and the place waits for more. */
  'itFits',
  /** On a plate or on another item. */
  'cannotLieHere',
  /** After Action or the Magnifier away from the lantern. */
  'tooDark',
] as const;
export type ToastCode = (typeof TOAST_CODES)[number];

/** A short private message after Action or the Magnifier. */
export interface Toast {
  /** Counts the messages of this player, so that two identical ones in a row differ. */
  readonly number: number;
  /** A text from the room file or a code. */
  readonly text: LocalizedText | ToastCode;
}

/** How the room ended. */
export interface Completed {
  readonly durationMs: number;
  /** For the end screen. */
  readonly title: LocalizedText;
  /** The sentences with which the story ends, if the room has any; only for the last room. */
  readonly ending?: readonly LocalizedText[];
  /** When everybody set off for the next room, on the clock of the server; `null` = the result is still on the TV. */
  readonly walkingSince: number | null;
}

/** The time of a finished room, rounded down. */
export function secondsOf({ durationMs }: Completed): number {
  return Math.floor(durationMs / 1000);
}

/** Whether the room is finished and everybody is on the way to the next one. */
export function isWalking({ completed }: GameState): boolean {
  return completed !== null && completed.walkingSince !== null;
}

/** What happens in the room. Names are in the lobby, the size of the room in its file. */
export interface GameState {
  readonly roomId: string;
  /** When the room opened, in milliseconds of the clock of the server. */
  readonly startedAt: number;
  /** Whole seconds of every room finished before this one, in the order of play; empty in the first one. */
  readonly earlierSeconds: readonly number[];
  /** `null` until the room is completed; after that no player can change anything. */
  readonly completed: Completed | null;
  /** Only elves on the floor. */
  readonly tiles: Readonly<ElfTiles>;
  /** Where the elves of absent players stood; these tiles are free to enter. */
  readonly absentTiles: Readonly<ElfTiles>;
  /** Current tiles of the objects that were moved; the others are where the room file puts them. */
  readonly movedTiles: MovedTiles;
  /** What has happened in the room; only a rule with `clearFlag` takes one back before the next room opens. */
  readonly flags: readonly string[];
  /** Plates that elves stand on, by the id of the group; what is done is in `flags`. */
  readonly plates: Readonly<Record<string, PlatesInUse>>;
  /** Where every item of the room is, by its id. */
  readonly items: Readonly<Record<string, ItemSpot>>;
  /** When the last Action of the player was carried out, on the clock of the server; left out after a step. */
  readonly lastActionAt: Readonly<Record<PlayerId, number>>;
  /** The last message of every connected player who has got one. */
  readonly toasts: Readonly<Record<PlayerId, Toast>>;
  /** The id of the object whose close-up the player has open. */
  readonly inspecting: Readonly<Record<PlayerId, string>>;
  /** How many wrong codes the player has typed since the close-up was opened; left out = none. */
  readonly wrongCodes: Readonly<Record<PlayerId, number>>;
  /** Wrong codes and rules with the effect `mistake` in this room; public, never saved. */
  readonly mistakes: number;
  /** The codes of all rooms come from it. The same until the end of the adventure; never sent and never printed. */
  readonly seed: number;
}

/**
 * The game that belongs to the lobby after its change: none before Start, and the starting tiles when a room opens
 * (`game` is `null`). The elf of an absent player leaves the floor and returns to its tile or the nearest free one, the
 * elf of an ended seat is gone, and the others stay where they are. A player who is away loses the last message and the
 * open close-up, and the item in the hands falls on the floor. `now` is for the opening of a room and for plates, `seed` only for the
 * opening. The same object when nothing changed.
 */
export function gameAfterLobbyChange(
  game: GameState | null,
  lobby: LobbyState,
  room: Room,
  now: number,
  seed: number,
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
  const movedTiles = game?.movedTiles ?? {};
  const flags = game?.flags ?? [];
  const floor = roomNow(room, { movedTiles, flags, seed: game?.seed ?? seed });
  // Only now, when all the elves that stay have their tiles.
  for (const [elf, lastTile] of returning) tiles[elf] = nearestFreeTile(tiles, floor, lastTile);

  if (game === null)
    return {
      ...{ roomId: room.id, startedAt: now, earlierSeconds: [], completed: null },
      ...{
        tiles,
        absentTiles,
        movedTiles,
        flags,
        plates: {},
        toasts: {},
        inspecting: {},
        wrongCodes: {},
        mistakes: 0,
      },
      ...{ items: itemsAtStart(room), lastActionAt: {} },
      seed,
    };
  const toasts = ofConnected(game.toasts, lobby);
  const inspecting = ofConnected(game.inspecting, lobby);
  const { items } = withItemsDropped(game, room, (elf) => tiles[elf] === undefined);
  const lastActionAt = ofConnected(game.lastActionAt, lobby);
  const isSame =
    sameTiles(game.tiles, tiles) &&
    sameTiles(game.absentTiles, absentTiles) &&
    toasts === game.toasts &&
    inspecting === game.inspecting &&
    items === game.items &&
    lastActionAt === game.lastActionAt;
  if (isSame) return game;
  const changed = { ...game, tiles, absentTiles, toasts, inspecting, items, lastActionAt };
  return settlePlates(changed, lobby, room, now);
}

/**
 * For a player who comes back although the loss of the connection was not noticed: without the last message and the
 * open close-up, and with empty hands, because the item falls on the floor. The same object when there is nothing to
 * take away.
 */
export function withoutPrivate(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId,
  room: Room,
): GameState | null {
  if (game === null) return null;
  const elf = lobby.players.find((player) => player.id === id)?.elf ?? null;
  const closed = withoutLastAction(withoutCloseUp(game, id), id);
  const dropped = withItemsDropped(closed, room, (other) => other === elf);
  const toasts = withoutPlayer(dropped.toasts, id);
  return toasts === dropped.toasts ? dropped : { ...dropped, toasts };
}

/** Opens the close-up of the object for the player and forgets the wrong codes typed before. */
export function withCloseUp(game: GameState, id: PlayerId, objectId: string): GameState {
  const inspecting = { ...game.inspecting, [id]: objectId };
  return { ...game, inspecting, wrongCodes: withoutPlayer(game.wrongCodes, id) };
}

/** The same object when the player has no close-up open. */
export function withoutCloseUp(game: GameState, id: PlayerId): GameState {
  const inspecting = withoutPlayer(game.inspecting, id);
  return inspecting === game.inspecting ? game : { ...game, inspecting };
}

/** The next Action of the player works at once. The same object when there is no last one. */
export function withoutLastAction(game: GameState, id: PlayerId): GameState {
  const lastActionAt = withoutPlayer(game.lastActionAt, id);
  return lastActionAt === game.lastActionAt ? game : { ...game, lastActionAt };
}

/** Closes the close-ups that are not kept. The same object when all are. */
export function keepCloseUps(
  game: GameState,
  isKept: (id: PlayerId, objectId: string) => boolean,
): GameState {
  const inspecting = only(game.inspecting, isKept);
  return inspecting === game.inspecting ? game : { ...game, inspecting };
}

type OfPlayers<T> = Readonly<Record<PlayerId, T>>;

function withoutPlayer<T>(all: OfPlayers<T>, id: PlayerId): OfPlayers<T> {
  return only(all, (other) => other !== id);
}

function ofConnected<T>(all: OfPlayers<T>, { players }: LobbyState): OfPlayers<T> {
  return only(all, (id) => players.some((player) => player.id === id && player.absentSince === null));
}

/** The same object when nobody is left out. */
function only<T>(all: OfPlayers<T>, isKept: (id: PlayerId, value: T) => boolean): OfPlayers<T> {
  const entries = Object.entries(all);
  const kept = entries.filter(([id, value]) => isKept(id, value));
  return kept.length === entries.length ? all : Object.fromEntries(kept);
}

/** Tiles that did not change are the same objects. */
function sameTiles(a: GameState['tiles'], b: GameState['tiles']): boolean {
  const elves = Object.keys(a) as ElfId[];
  return elves.length === Object.keys(b).length && elves.every((elf) => a[elf] === b[elf]);
}
