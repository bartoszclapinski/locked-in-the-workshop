import { hostOf, reopenLobby, type LobbyState, type PlayerId } from '../lobby/lobby';
import { roomAfter, type Adventure } from '../rooms/adventure';
import type { GameState } from './gameState';

export type PlayAgainResult = { ok: true; state: LobbyState } | { ok: false; code: 'notAllowed' };

/**
 * The host goes back with everybody from the completed last room to the choice of an elf. `id` is `undefined` for a
 * phone that has not joined.
 */
export function playAgain(
  game: GameState | null,
  lobby: LobbyState,
  id: PlayerId | undefined,
  adventure: Adventure,
  now: number,
): PlayAgainResult {
  const refused: PlayAgainResult = { ok: false, code: 'notAllowed' };
  if (id === undefined || hostOf(lobby)?.id !== id) return refused;
  if (game === null || game.completed === null || roomAfter(adventure, game.roomId) !== null) return refused;
  return { ok: true, state: reopenLobby(lobby, now) };
}
