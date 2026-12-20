import { isLevel, type Level } from '../lobby/level';
import type { LobbyState, SavedGameOffer } from '../lobby/lobby';
import { roomAfter, type Adventure } from '../rooms/adventure';
import { MAX_SEED } from '../rooms/drawnCodes';
import { isFields } from '../rooms/fields';
import { secondsOf, type GameState } from './gameState';
import { openRoomAfter } from './nextRoom';

/** Changes when a field gets another meaning. */
export const SAVE_VERSION = 1;

/** A game between two rooms. Nothing in it is personal; the seed is as secret as in `GameState`. */
export interface SavedGame {
  readonly version: typeof SAVE_VERSION;
  /** The room code with diacritics. */
  readonly room: string;
  readonly level: Level;
  readonly seed: number;
  readonly lastRoomId: string;
  /** Whole seconds of every finished room, in the order of play; the last one is of `lastRoomId`. */
  readonly seconds: readonly number[];
}

/** What to save now; `null` before the end of the room and after the last room. */
export function savedAfter(game: GameState, lobby: LobbyState, adventure: Adventure): SavedGame | null {
  const { completed, roomId, seed, earlierSeconds } = game;
  if (completed === null || roomAfter(adventure, roomId) === null) return null;
  return {
    version: SAVE_VERSION,
    room: lobby.room,
    level: lobby.level,
    seed,
    lastRoomId: roomId,
    seconds: [...earlierSeconds, secondsOf(completed)],
  };
}

/**
 * Throws an `Error` that says which field is wrong, and never what is in it. A room may have been added to the adventure
 * or taken away since then, so the number of times is not compared with the place of the room.
 */
export function readSavedGame(data: unknown, adventure: Adventure): SavedGame {
  if (!isFields(data)) throw new Error('it is not an object');
  const { version, room, level, seed, seconds, lastRoomId } = data;
  if (version !== SAVE_VERSION) throw new Error('it has another version of the format');
  if (typeof room !== 'string' || room === '') throw new Error('room is wrong');
  if (!isLevel(level)) throw new Error('level is wrong');
  if (!isWholeFromZero(seed) || seed > MAX_SEED) throw new Error('seed is wrong');
  if (!Array.isArray(seconds) || seconds.length === 0 || !seconds.every(isWholeFromZero)) {
    throw new Error('seconds is wrong');
  }
  if (typeof lastRoomId !== 'string' || lastRoomId === '') throw new Error('lastRoomId is wrong');
  if (!adventure.rooms.some(({ id }) => id === lastRoomId)) {
    throw new Error('the last finished room is not in the adventure');
  }
  if (roomAfter(adventure, lastRoomId) === null) throw new Error('no room comes after it');
  return { version, room, level, seed, lastRoomId, seconds };
}

function isWholeFromZero(value: unknown): value is number {
  return Number.isSafeInteger(value) && (value as number) >= 0;
}

/** What the lobby shows of it, with playing on chosen. */
export function offerOf({ lastRoomId, level }: SavedGame, adventure: Adventure): SavedGameOffer {
  const next = roomAfter(adventure, lastRoomId);
  const named = adventure.floors.flatMap(({ rooms }) => rooms).find(({ id }) => id === next?.id);
  if (named === undefined) throw new Error('there is nothing to play on');
  return { nextRoom: named.name, level, playOn: true };
}

/** The game of the save in the room after the last finished one, for the players of this lobby, which has started. */
export function playOn(saved: SavedGame, lobby: LobbyState, adventure: Adventure, now: number): GameState {
  const game = openRoomAfter(saved, lobby, adventure, now);
  if (game === null) throw new Error('there is nothing to play on');
  return game;
}
