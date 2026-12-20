import type { LocalizedText } from '../i18n/localizedText';
import type { ElfId } from './elves';
import type { Level } from './level';
import { canStart, hostOf, type LobbyState, type PlayerId } from './lobby';

/** What the TV shows of one player. */
export interface TvLobbyPlayer {
  readonly id: PlayerId;
  readonly name: string;
  readonly elf: ElfId | null;
  readonly ready: boolean;
  readonly connected: boolean;
}

/** The saved game as the screens show it. Its level is the one of the lobby while it is played on. */
export interface SavedGameView {
  readonly nextRoom: LocalizedText;
  readonly playOn: boolean;
}

/** The lobby as the TV shows it. */
export interface TvLobby {
  readonly room: string;
  /** In joining order. */
  readonly players: readonly TvLobbyPlayer[];
  /** The first connected player; `null` when nobody is connected. */
  readonly hostId: PlayerId | null;
  readonly canStart: boolean;
  readonly level: Level;
  /** Left out = there is none. */
  readonly savedGame?: SavedGameView;
}

export interface TakenElf {
  readonly elf: ElfId;
  readonly name: string;
}

/** What one phone shows of the lobby. */
export interface LobbyPhoneView {
  readonly screen: 'chooseElf' | 'lobby' | 'pad';
  readonly elf: ElfId | null;
  /** Elves of the others, in joining order. */
  readonly takenElves: readonly TakenElf[];
  readonly isHost: boolean;
  readonly hostName: string;
  readonly canStart: boolean;
  /** Players who are not ready, in joining order; empty and `!canStart` = fewer than `MIN_PLAYERS`. */
  readonly waitingFor: readonly string[];
  readonly level: Level;
  /** Left out = there is none, or the game is on. */
  readonly savedGame?: SavedGameView;
}

/** Picks the fields of the players one by one, so that nothing else from the state gets to the TV. */
export function lobbyForTv(state: LobbyState): TvLobby {
  return {
    room: state.room,
    players: state.players.map(({ id, name, elf, ready, absentSince }) => ({
      id,
      name,
      elf,
      ready,
      connected: absentSince === null,
    })),
    hostId: hostOf(state)?.id ?? null,
    canStart: canStart(state),
    level: state.level,
    ...savedGameOf(state),
  };
}

/** Throws for a player who is not in the lobby, and when nobody is connected. */
export function viewForPlayer(state: LobbyState, id: PlayerId): LobbyPhoneView {
  const player = state.players.find((other) => other.id === id);
  const host = hostOf(state);
  if (!player || !host) throw new Error(`no player ${id} in the lobby`);
  return {
    screen: state.started ? 'pad' : player.ready ? 'lobby' : 'chooseElf',
    elf: player.elf,
    takenElves: state.players.flatMap(({ id: otherId, name, elf }) =>
      otherId === id || elf === null ? [] : [{ elf, name }],
    ),
    isHost: host === player,
    hostName: host.name,
    canStart: canStart(state),
    waitingFor: state.players.filter(({ ready }) => !ready).map(({ name }) => name),
    level: state.level,
    ...(state.started ? {} : savedGameOf(state)),
  };
}

function savedGameOf({ savedGame }: LobbyState): { savedGame?: SavedGameView } {
  if (savedGame === null) return {};
  const { nextRoom, playOn } = savedGame;
  return { savedGame: { nextRoom, playOn } };
}
