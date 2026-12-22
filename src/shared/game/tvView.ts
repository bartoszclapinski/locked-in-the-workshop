import type { GridSize, Tile } from '../grid/tile';
import type { LocalizedText } from '../i18n/localizedText';
import type { ElfId } from '../lobby/elves';
import { hostOf, type LobbyState, type PlayerId } from '../lobby/lobby';
import type { ItemColor, ItemLook, RoomItem } from '../rooms/items';
import type { ObjectDecor, ObjectLook, ObjectSign } from '../rooms/objects';
import { roomNow, type PlacedObject } from '../rooms/placedRoom';
import type { Room } from '../rooms/room';
import { secondsOf, type GameState } from './gameState';
import type { ItemSpot } from './items';
import { isDark } from './light';
import { platesForTv, type TvPlateGroup } from './plates';
import type { TvMapView } from './tvMap';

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

/** The room of the view. `TvRoom` stays for the shapes, which also draw a parsed `Room`. */
export interface TvOpenRoom extends TvRoom {
  /** The place on the list of the adventure, from 1. */
  readonly number: number;
  readonly name: LocalizedText;
}

/** What the view needs from outside the game: only of the open room, so that the TV learns nothing of later ones. */
export interface TvRoomInfo {
  readonly number: number;
  readonly name: LocalizedText;
  /** On the clock of `GameState.startedAt`: the moment of sending. */
  readonly now: number;
  /** Left out = this room is the last one. */
  readonly hasNextRoom?: boolean;
  /** The end of this room is in the saved game; left out = it is not. */
  readonly saved?: boolean;
}

/** The public part of an object; its rules stay on the server. */
export interface TvObject {
  readonly id: string;
  readonly look: ObjectLook;
  /**
   * Of a reindeer, a valve, a cabinet of drawers, a toy or a cookie, the rune of an open book, or the time on a clock of the
   * tower; left out = none, a closed book, or a clock without a time.
   */
  readonly sign?: ObjectSign;
  /** Only a picture; left out = none. */
  readonly decor?: ObjectDecor;
  /** Where it stands now. */
  readonly tiles: readonly Tile[];
  readonly open: boolean;
}

/** The public part of an item. Its name and label are only for the phones, and its id may give a decoy away. */
export interface TvItem {
  readonly look: ItemLook;
  /** Only a present has one. */
  readonly color: ItemColor | null;
  readonly hasLabel: boolean;
  readonly at: ItemSpot;
  /** How far the lantern lights the room, in tiles; only while the room is dark. */
  readonly radius?: number;
}

interface TvRoomParts {
  readonly room: TvOpenRoom;
  /** In joining order. */
  readonly players: readonly TvPlayer[];
  readonly objects: readonly TvObject[];
  /** Groups of pressure plates. */
  readonly plates: readonly TvPlateGroup[];
  /** In the order of the room file, so that the TV knows an item by its number. */
  readonly items: readonly TvItem[];
  /** Only what the lantern lights may be seen; left out = everything. */
  readonly dark?: true;
}

/** The room, and after the end the room with the result. */
export type TvRoomView =
  | ({
      readonly scene: 'room';
      /** Whole milliseconds since the opening, at the moment of sending; the TV counts on by itself. */
      readonly elapsedMs: number;
      /** Wrong codes and rules with the effect `mistake` in this room; says nothing else (ADR 0005). */
      readonly mistakes: number;
    } & TvRoomParts)
  | ({
      readonly scene: 'roomDone';
      readonly title: LocalizedText;
      /** From the opening of the room to its end, rounded down. */
      readonly seconds: number;
      /** Who can go on or play again; `null` when nobody is connected. */
      readonly hostId: PlayerId | null;
      /** `false` = it was the last one. */
      readonly hasNextRoom: boolean;
      /** Of this room and all before it; `null` in the first one, where it would be the same number. */
      readonly totalSeconds: number | null;
      /** The sentences with which the story ends; `null` = only the result, also whenever there is a next room. */
      readonly ending: readonly LocalizedText[] | null;
      /** A break is safe now; left out = the game was not saved, also after the last room. */
      readonly saved?: true;
    } & TvRoomParts);

/** Everything the TV shows after Start. */
export type TvView = TvRoomView | TvMapView;

/** Picks the fields of the room and the objects one by one, so that nothing secret from its file gets to the TV. */
export function viewForTv(game: GameState, lobby: LobbyState, room: Room, info: TvRoomInfo): TvRoomView {
  const { id, cols, rows, tileWidth } = room;
  const { number, name, hasNextRoom = false, saved = false } = info;
  const dark = isDark(game, room);
  const parts: TvRoomParts = {
    room: { id, cols, rows, tileWidth, number, name },
    players: lobby.players.flatMap(({ id, name, elf, absentSince }): TvPlayer[] => {
      if (elf === null) return [];
      const tile = game.tiles[elf] ?? null;
      const looking = game.inspecting[id] !== undefined;
      return [{ id, name, elf, connected: absentSince === null, tile, looking }];
    }),
    objects: roomNow(room, game).objects.map(tvObject),
    plates: platesForTv(game, room),
    items: room.items.flatMap((item) => tvItem(item, game.items[item.id], dark)),
    ...(dark ? { dark } : {}),
  };
  if (game.completed === null) {
    const elapsedMs = Math.max(0, Math.floor(info.now - game.startedAt));
    return { scene: 'room', elapsedMs, mistakes: game.mistakes, ...parts };
  }
  const { title } = game.completed;
  const ending = hasNextRoom ? null : (game.completed.ending ?? null);
  const seconds = secondsOf(game.completed);
  const { earlierSeconds } = game;
  const totalSeconds =
    earlierSeconds.length === 0 ? null : earlierSeconds.reduce((sum, one) => sum + one, seconds);
  const hostId = hostOf(lobby)?.id ?? null;
  const end = { title, seconds, hostId, hasNextRoom, totalSeconds, ending };
  return { scene: 'roomDone', ...parts, ...end, ...(saved && hasNextRoom ? { saved } : {}) };
}

function tvObject({ id, look, sign, decor, tiles, isOpen }: PlacedObject): TvObject {
  const extra = { ...(sign === undefined ? {} : { sign }), ...(decor === undefined ? {} : { decor }) };
  return { id, look, ...extra, tiles, open: isOpen };
}

function tvItem({ look, color, label, radius }: RoomItem, at: ItemSpot | undefined, dark: boolean): TvItem[] {
  if (at === undefined) return [];
  return [{ look, color, hasLabel: label !== null, at, ...(dark && radius !== undefined ? { radius } : {}) }];
}
