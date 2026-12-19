import type { ElfId } from './elves';
import { normalizePlayerName, uniquePlayerName } from './playerName';
import { sameRoomCode } from './roomCode';

/** Public (the TV gets it); it does not let anyone take over a seat. */
export type PlayerId = string;

export const MAX_PLAYERS = 6;

export interface LobbyPlayer {
  readonly id: PlayerId;
  readonly name: string;
  /** At most one player has a given elf. */
  readonly elf: ElfId | null;
  readonly ready: boolean;
}

export interface LobbyState {
  /** Room code with diacritics, as shown on the TV. */
  readonly room: string;
  /** In joining order. */
  readonly players: readonly LobbyPlayer[];
  readonly nextPlayerNumber: number;
}

export type JoinResult =
  | { ok: true; state: LobbyState; player: LobbyPlayer }
  | { ok: false; code: 'wrongRoom' | 'badName' | 'roomFull' };

export function createLobby(room: string): LobbyState {
  return { room, players: [], nextPlayerNumber: 1 };
}

export function joinLobby(state: LobbyState, request: { room: string; name: string }): JoinResult {
  if (!sameRoomCode(request.room, state.room)) return { ok: false, code: 'wrongRoom' };
  const typedName = normalizePlayerName(request.name);
  if (typedName === null) return { ok: false, code: 'badName' };
  if (state.players.length >= MAX_PLAYERS) return { ok: false, code: 'roomFull' };

  const takenNames = state.players.map((player) => player.name);
  const player: LobbyPlayer = {
    id: `p${state.nextPlayerNumber}`,
    name: uniquePlayerName(typedName, takenNames),
    elf: null,
    ready: false,
  };
  return {
    ok: true,
    player,
    state: { ...state, players: [...state.players, player], nextPlayerNumber: state.nextPlayerNumber + 1 },
  };
}

/** An unknown id gives back the same state object. */
export function leaveLobby(state: LobbyState, id: PlayerId): LobbyState {
  const players = state.players.filter((player) => player.id !== id);
  return players.length === state.players.length ? state : { ...state, players };
}
