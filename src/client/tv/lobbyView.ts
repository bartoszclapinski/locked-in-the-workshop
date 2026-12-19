import type { Language } from '../../shared/i18n/language';
import type { ElfId } from '../../shared/lobby/elves';
import { MAX_PLAYERS } from '../../shared/lobby/lobby';
import { strings as commonStrings } from '../common/strings';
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
  /** The chosen difficulty; empty before the first `lobbyInfo`. */
  readonly level: string;
}

export function lobbyView({ status, lobby }: TvModel, language: Language): LobbyView {
  const t = strings[language];
  const { levelIs, ...names } = commonStrings[language];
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
    level: lobby === null ? '' : levelIs(names[lobby.level]),
  };
}
