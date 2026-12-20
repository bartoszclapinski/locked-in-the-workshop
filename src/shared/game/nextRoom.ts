import { hostOf, type LobbyState, type PlayerId } from '../lobby/lobby';
import { roomAfter, type Adventure } from '../rooms/adventure';
import { gameAfterLobbyChange, isWalking, secondsOf, type GameState } from './gameState';

/** How long the map is on the TV. */
export const WALK_MS = 6000;

export type NextRoomResult = { ok: true; state: GameState } | { ok: false; code: 'notAllowed' };

/**
 * The host sets off with everybody from a completed room to the one after it. Until the walk is over, the game is still
 * the completed room. `id` is `undefined` for a phone that has not joined.
 */
export function startWalk(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId | undefined,
  adventure: Adventure,
  now: number,
): NextRoomResult {
  const refused: NextRoomResult = { ok: false, code: 'notAllowed' };
  if (id === undefined || hostOf(lobby)?.id !== id) return refused;
  if (game === null || game.completed === null || isWalking(game)) return refused;
  if (roomAfter(adventure, game.roomId) === null) return refused;
  return { ok: true, state: { ...game, completed: { ...game.completed, walkingSince: now } } };
}

/**
 * Once the walk is over, a new game in the next room for the same players, which keeps only the times and the seed; until then, and
 * when nobody is walking, the same object.
 */
export function openAfterWalk(
  game: GameState | null,
  lobby: LobbyState,
  adventure: Adventure,
  now: number,
  walkMs: number,
): GameState | null {
  const completed = game?.completed ?? null;
  if (game === null || completed === null || completed.walkingSince === null) return game;
  if (now - completed.walkingSince < walkMs) return game;
  const seconds = [...game.earlierSeconds, secondsOf(completed)];
  return openRoomAfter({ lastRoomId: game.roomId, seed: game.seed, seconds }, lobby, adventure, now);
}

/** All that a room leaves for the next one. */
interface Finished {
  readonly lastRoomId: string;
  readonly seed: number;
  /** Of every finished room, in the order of play. */
  readonly seconds: readonly number[];
}

/** `null` after the last room. */
export function openRoomAfter(
  { lastRoomId, seed, seconds }: Finished,
  lobby: LobbyState,
  adventure: Adventure,
  now: number,
): GameState | null {
  const room = roomAfter(adventure, lastRoomId);
  const next = room && gameAfterLobbyChange(null, lobby, room, now, seed);
  return next && { ...next, earlierSeconds: seconds };
}
