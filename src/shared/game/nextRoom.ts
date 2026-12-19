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
 * Once the walk is over, a new game in the next room for the same players, which keeps only the times; until then, and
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
  const room = roomAfter(adventure, game.roomId);
  const next = room && gameAfterLobbyChange(null, lobby, room, now);
  return next && { ...next, earlierSeconds: [...game.earlierSeconds, secondsOf(completed)] };
}

/** Both at once, until the server waits for the walk. */
export function nextRoom(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId | undefined,
  adventure: Adventure,
  now: number,
): NextRoomResult {
  const walk = startWalk(game, lobby, id, adventure, now);
  const state = walk.ok ? openAfterWalk(walk.state, lobby, adventure, now, 0) : null;
  return state === null ? { ok: false, code: 'notAllowed' } : { ok: true, state };
}
