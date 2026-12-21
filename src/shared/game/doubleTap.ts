import type { PlayerId } from '../lobby/lobby';
import type { GameState } from './gameState';

/** For so long after an Action, another one of the same player does nothing, unless a step came first: children tap twice. */
export const DOUBLE_TAP_MS = 500;

/** Whether an Action at this moment would be the second tap of a double tap. */
export function isDoubleTap({ lastActionAt }: GameState, id: PlayerId, now: number): boolean {
  const last = lastActionAt[id];
  return last !== undefined && now - last < DOUBLE_TAP_MS;
}

export function withLastAction(game: GameState, id: PlayerId, now: number): GameState {
  return { ...game, lastActionAt: { ...game.lastActionAt, [id]: now } };
}
