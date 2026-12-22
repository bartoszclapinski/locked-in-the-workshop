import type { Language } from '../../shared/i18n/language';
import type { ElfId } from '../../shared/lobby/elves';
import { MAX_PLAYERS } from '../../shared/lobby/lobby';
import { levelLine } from '../common/levelLine';
import { soundLine } from './sound/soundState';
import { strings } from './strings';
import type { TvModel } from './tvModel';

export interface LobbyTile {
  readonly name: string;
  /** `null` until the player chooses one. */
  readonly elf: ElfId | null;
  /** Always false for an absent player. */
  readonly ready: boolean;
  readonly connected: boolean;
}

/** Everything in the lobby that changes; drawn by Phaser and mirrored into the DOM. */
export interface LobbyView {
  readonly scene: 'lobby';
  readonly language: Language;
  /** Empty when connected. */
  readonly status: string;
  readonly joinUrl: string | null;
  /** What to type on the phone, e.g. `192.168.1.20:3000`; empty without a network. */
  readonly address: string;
  /** A request to connect the laptop to Wi-Fi; empty when there is a network. */
  readonly notice: string;
  /** Empty before the first `lobbyInfo`. */
  readonly codeLetters: readonly string[];
  /** `2 / 6`; empty before the first `lobbyInfo`. */
  readonly counter: string;
  /** One entry per place; `null` = empty. */
  readonly tiles: readonly (LobbyTile | null)[];
  /** How the game starts; empty before the first `lobbyInfo`. */
  readonly hint: string;
  /** The chosen difficulty, and before it the next room of a saved game that is played on; empty before the first `lobbyInfo`. */
  readonly level: string;
  /** The key for full screen; empty when the browser is in full screen already or has no such key. */
  readonly fullScreen: string;
  /** The key M; empty without Web Audio, where it does nothing. */
  readonly musicKey: string;
  /** The setting of the key M. */
  readonly musicOn: boolean;
  /** The request to turn on the sound, or the note after M; usually empty. */
  readonly soundLine: string;
}

export function lobbyView(model: TvModel, language: Language): LobbyView {
  const { status, lobby, remindsOfFullScreen } = model;
  const t = strings[language];
  const players = lobby?.players ?? [];
  const joinUrl = lobby?.joinUrl ?? null;
  const host = players.find(({ id }) => id === lobby?.hostId);
  const hint = lobby?.canStart && host ? t.everyoneReady(host.name) : t.startHint;
  return {
    scene: 'lobby',
    language,
    status: status === 'connected' ? '' : t[status],
    joinUrl,
    address: joinUrl === null ? '' : new URL(joinUrl).host,
    notice: lobby !== null && joinUrl === null ? t.noNetwork : '',
    codeLetters: lobby === null ? [] : [...lobby.room],
    counter: lobby === null ? '' : `${players.length} / ${MAX_PLAYERS}`,
    tiles: Array.from({ length: MAX_PLAYERS }, (_, i) => {
      const player = players[i];
      if (!player) return null;
      const { name, elf, ready, connected } = player;
      return { name, elf, ready: ready && connected, connected };
    }),
    hint: lobby === null ? '' : hint,
    level: lobby === null ? '' : levelLine(lobby, language),
    fullScreen: remindsOfFullScreen ? t.fullScreen : '',
    musicKey: model.sound === 'none' ? '' : t.musicKey,
    musicOn: model.musicOn,
    soundLine: soundLine(model, language),
  };
}
