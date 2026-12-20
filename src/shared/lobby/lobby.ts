import type { LocalizedText } from '../i18n/localizedText';
import type { ElfId } from './elves';
import type { Level } from './level';
import { normalizePlayerName, uniquePlayerName } from './playerName';
import { sameRoomCode } from './roomCode';

/** Public (the TV gets it); it does not let anyone take over a seat. */
export type PlayerId = string;

export const MAX_PLAYERS = 6;
/** Fewer cannot start the game. */
export const MIN_PLAYERS = 2;

/** A seat in the workshop; it outlives the connection of its player. */
export interface LobbyPlayer {
  readonly id: PlayerId;
  readonly name: string;
  /** At most one player has a given elf. */
  readonly elf: ElfId | null;
  readonly ready: boolean;
  /** When the connection was lost, in milliseconds of the clock of the server; `null` = connected. */
  readonly absentSince: number | null;
}

/** How long seats wait for their players, in milliseconds. */
export interface SeatLimits {
  /** Before Start, for each seat. */
  readonly lobbyMs: number;
  /** After Start, for all seats together, since the last connection was lost. */
  readonly gameMs: number;
}

export const SEAT_LIMITS: SeatLimits = { lobbyMs: 60_000, gameMs: 600_000 };

/** A game between two rooms that can be played on, as the lobby needs it. The save itself stays on the server. */
export interface SavedGameOffer {
  /** The name of the room that opens. */
  readonly nextRoom: LocalizedText;
  readonly level: Level;
  /** Whether Start plays it on; `false` = a new game. */
  readonly playOn: boolean;
}

export interface LobbyState {
  /** Room code with diacritics, as shown on the TV. */
  readonly room: string;
  /** In joining order. */
  readonly players: readonly LobbyPlayer[];
  readonly nextPlayerNumber: number;
  /** The game is on: nobody new can join until all seats end. */
  readonly started: boolean;
  /** Of the whole adventure; nobody can change it after Start. With a saved game that is played on it is the saved one. */
  readonly level: Level;
  /** `null` = there is nothing to play on. */
  readonly savedGame: SavedGameOffer | null;
}

export type JoinResult =
  | { ok: true; state: LobbyState; player: LobbyPlayer }
  | { ok: false; code: 'wrongRoom' | 'gameStarted' | 'badName' | 'roomFull' };

export function createLobby(room: string, savedGame: SavedGameOffer | null = null): LobbyState {
  return { room, players: [], nextPlayerNumber: 1, started: false, ...choicesAtFirst(savedGame) };
}

/** What is chosen in a lobby that has just opened: to play on, or a new game on Normal. */
function choicesAtFirst(savedGame: SavedGameOffer | null): Pick<LobbyState, 'level' | 'savedGame'> {
  if (savedGame === null) return { level: 'normal', savedGame };
  return { level: savedGame.level, savedGame: { ...savedGame, playOn: true } };
}

/** During a game, after a room has ended. The level stays. */
export function withSavedGame(state: LobbyState, savedGame: SavedGameOffer | null): LobbyState {
  return { ...state, savedGame };
}

/** A known `seat` is given back whatever the name is, also after Start; an unknown one is ignored. */
export function joinLobby(
  state: LobbyState,
  request: { room: string; name: string; seat?: PlayerId | undefined },
): JoinResult {
  if (!sameRoomCode(request.room, state.room)) return { ok: false, code: 'wrongRoom' };
  const seated = state.players.find(({ id }) => id === request.seat);
  if (seated) return returnTo(state, seated);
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
    absentSince: null,
  };
  return {
    ok: true,
    player,
    state: { ...state, players: [...state.players, player], nextPlayerNumber: state.nextPlayerNumber + 1 },
  };
}

/** The same state object when the loss of the connection was not noticed. */
function returnTo(state: LobbyState, seated: LobbyPlayer): JoinResult {
  if (seated.absentSince === null) return { ok: true, state, player: seated };
  const player = { ...seated, absentSince: null };
  return { ok: true, state: withSeat(state, seated, player), player };
}

/** The player has lost the connection. The same state object for an unknown id or a player already absent. */
export function markAbsent(state: LobbyState, id: PlayerId, now: number): LobbyState {
  const player = state.players.find((other) => other.id === id);
  if (!player || player.absentSince !== null) return state;
  return withSeat(state, player, { ...player, absentSince: now });
}

function withSeat(state: LobbyState, old: LobbyPlayer, next: LobbyPlayer): LobbyState {
  return { ...state, players: state.players.map((other) => (other === old ? next : other)) };
}

/**
 * Ends the seats that have waited too long: one by one before Start, and after Start all together once nobody has been
 * connected for long enough. The same state object when nothing changed.
 */
export function dropExpiredSeats(state: LobbyState, now: number, limits: SeatLimits): LobbyState {
  const { players, started } = state;
  const isOver = ({ absentSince }: LobbyPlayer): boolean =>
    absentSince !== null && now - absentSince >= (started ? limits.gameMs : limits.lobbyMs);
  if (started && !players.every(isOver)) return state;
  return players.filter(isOver).reduce((left, { id }) => leaveLobby(left, id), state);
}

/** The seat ends. An unknown id gives back the same state object. After the last seat the lobby opens again. */
export function leaveLobby(state: LobbyState, id: PlayerId): LobbyState {
  const players = state.players.filter((player) => player.id !== id);
  if (players.length === state.players.length) return state;
  if (players.length === 0) {
    return { ...state, players, started: false, ...choicesAtFirst(state.savedGame) };
  }
  return { ...state, players };
}

/**
 * After a game everybody chooses an elf again: the players keep their seats, elves and level, but nobody is ready. An absent
 * player has the whole time for the return from `now`.
 */
export function reopenLobby(state: LobbyState, now: number): LobbyState {
  const players = state.players.map((player) => ({
    ...player,
    ready: false,
    absentSince: player.absentSince === null ? null : now,
  }));
  return { ...state, players, started: false };
}

/** The player who joined first among those connected; `null` when nobody is. */
export function hostOf(state: LobbyState): LobbyPlayer | null {
  return state.players.find(({ absentSince }) => absentSince === null) ?? null;
}

export function canStart(state: LobbyState): boolean {
  return !state.started && state.players.length >= MIN_PLAYERS && state.players.every(({ ready }) => ready);
}
