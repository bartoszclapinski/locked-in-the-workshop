import type { PlayerId } from '../lobby/lobby';
import type { GameState, Toast } from './gameState';

/** The same object when the flag is already set. */
export function withFlag(game: GameState, flag: string): GameState {
  return game.flags.includes(flag) ? game : { ...game, flags: [...game.flags, flag] };
}

export function withToast(game: GameState, id: PlayerId, text: Toast['text']): GameState {
  const number = (game.toasts[id]?.number ?? 0) + 1;
  return { ...game, toasts: { ...game.toasts, [id]: { number, text } } };
}
