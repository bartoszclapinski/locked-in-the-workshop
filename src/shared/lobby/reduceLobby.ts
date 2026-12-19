import type { ElfId } from './elves';
import type { Level } from './level';
import { canStart, hostOf, type LobbyPlayer, type LobbyState, type PlayerId } from './lobby';

/** What a joined phone may ask for; the same shape as in the protocol. */
export type LobbyAction =
  | { t: 'chooseElf'; elf: ElfId }
  | { t: 'ready'; ready: boolean }
  /** Only from the host. */
  | { t: 'chooseLevel'; level: Level }
  | { t: 'start' };

type RefusalCode = 'elfTaken' | 'cannotStart' | 'gameStarted' | 'notAllowed';

export type LobbyResult =
  /** The same state object when nothing changed. */
  { ok: true; state: LobbyState } | { ok: false; code: RefusalCode };

const refuse = (code: RefusalCode): LobbyResult => ({ ok: false, code });

/** Decides about one request. `id` is `undefined` for a phone that has not joined. */
export function reduceLobby(state: LobbyState, id: PlayerId | undefined, action: LobbyAction): LobbyResult {
  const player = state.players.find((other) => other.id === id);
  if (!player) return refuse('notAllowed');
  if (state.started) return refuse('gameStarted');
  switch (action.t) {
    case 'chooseElf':
      return chooseElf(state, player, action.elf);
    case 'ready':
      if (action.ready && player.elf === null) return refuse('notAllowed');
      return { ok: true, state: withPlayer(state, player, { ready: action.ready }) };
    case 'chooseLevel':
      if (hostOf(state) !== player) return refuse('notAllowed');
      return { ok: true, state: action.level === state.level ? state : { ...state, level: action.level } };
    case 'start':
      if (hostOf(state) !== player) return refuse('notAllowed');
      return canStart(state) ? { ok: true, state: { ...state, started: true } } : refuse('cannotStart');
  }
}

function chooseElf(state: LobbyState, player: LobbyPlayer, elf: ElfId): LobbyResult {
  if (player.ready) return refuse('notAllowed');
  if (state.players.some((other) => other !== player && other.elf === elf)) return refuse('elfTaken');
  return { ok: true, state: withPlayer(state, player, { elf }) };
}

function withPlayer(
  state: LobbyState,
  player: LobbyPlayer,
  change: Partial<Pick<LobbyPlayer, 'elf' | 'ready'>>,
): LobbyState {
  const next = { ...player, ...change };
  if (next.elf === player.elf && next.ready === player.ready) return state;
  return { ...state, players: state.players.map((other) => (other === player ? next : other)) };
}
