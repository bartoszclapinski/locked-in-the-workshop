import type { LobbyState, PlayerId } from '../lobby/lobby';
import { viewForPlayer, type LobbyPhoneView } from '../lobby/views';
import type { GameState, Toast } from './gameState';

/** Everything one phone shows after joining. */
export interface PhoneView extends LobbyPhoneView {
  /** The last message of this player; only this phone gets it. */
  readonly toast: Toast | null;
}

/** Throws for a player who is not in the lobby, and when nobody is connected. */
export function viewForPhone(game: GameState | null, lobby: LobbyState, id: PlayerId): PhoneView {
  return { ...viewForPlayer(lobby, id), toast: game?.toasts[id] ?? null };
}
