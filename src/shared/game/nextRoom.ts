import { hostOf, type LobbyState, type PlayerId } from '../lobby/lobby';
import { roomAfter, type Adventure } from '../rooms/adventure';
import { gameAfterLobbyChange, secondsOf, type GameState } from './gameState';

export type NextRoomResult = { ok: true; state: GameState } | { ok: false; code: 'notAllowed' };

/**
 * The host goes on with everybody from a completed room to the one after it: a new game for the same players, which
 * keeps only the times. `id` is `undefined` for a phone that has not joined.
 */
export function nextRoom(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId | undefined,
  adventure: Adventure,
  now: number,
): NextRoomResult {
  const refused: NextRoomResult = { ok: false, code: 'notAllowed' };
  if (id === undefined || hostOf(lobby)?.id !== id) return refused;
  if (game === null || game.completed === null) return refused;
  const room = roomAfter(adventure, game.roomId);
  const state = room && gameAfterLobbyChange(null, lobby, room, now);
  if (state === null) return refused;
  const earlierSeconds = [...game.earlierSeconds, secondsOf(game.completed)];
  return { ok: true, state: { ...state, earlierSeconds } };
}
