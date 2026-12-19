import type { ElfId } from './elves';
import { normalizePlayerName, uniquePlayerName } from './playerName';
import { sameRoomCode } from './roomCode';

/** Public (the TV gets it); it does not let anyone take over a seat. */
export type PlayerId = string;

export const MAX_PLAYERS = 6;
/** Fewer cannot start the game. */
export const MIN_PLAYERS = 2;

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
  /** The game is on: nobody can join until the last player leaves. */
  readonly started: boolean;
}

export type JoinResult =
  | { ok: true; state: LobbyState; player: LobbyPlayer }
  | { ok: false; code: 'wrongRoom' | 'gameStarted' | 'badName' | 'roomFull' };

export function createLobby(room: string): LobbyState {
  return { room, players: [], nextPlayerNumber: 1, started: false };
}

export function joinLobby(state: LobbyState, request: { room: string; name: string }): JoinResult {
  if (!sameRoomCode(request.room, state.room)) return { ok: false, code: 'wrongRoom' };
  if (state.started) return { ok: false, code: 'gameStarted' };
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

/** An unknown id gives back the same state object. When the last player leaves, the lobby opens again. */
export function leaveLobby(state: LobbyState, id: PlayerId): LobbyState {
  const players = state.players.filter((player) => player.id !== id);
  if (players.length === state.players.length) return state;
  return { ...state, players, started: state.started && players.length > 0 };
}

/** The player who joined first among those present; `null` in an empty lobby. */
export function hostOf(state: LobbyState): LobbyPlayer | null {
  return state.players[0] ?? null;
}

export function canStart(state: LobbyState): boolean {
  return !state.started && state.players.length >= MIN_PLAYERS && state.players.every(({ ready }) => ready);
}
