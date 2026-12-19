import { hostOf, reopenLobby, type LobbyState, type PlayerId } from '../lobby/lobby';
import type { GameState } from './gameState';

export type PlayAgainResult = { ok: true; state: LobbyState } | { ok: false; code: 'notAllowed' };

/**
 * The host goes back with everybody from a completed room to the choice of an elf. `id` is `undefined` for a phone that
 * has not joined.
 */
export function playAgain(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId | undefined,
  now: number,
): PlayAgainResult {
  const isHost = id !== undefined && hostOf(lobby)?.id === id;
  if (!isHost || game === null || game.completed === null) return { ok: false, code: 'notAllowed' };
  return { ok: true, state: reopenLobby(lobby, now) };
}
