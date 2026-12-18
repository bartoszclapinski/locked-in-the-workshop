import type { Language } from '../../shared/i18n/language';
import { MAX_PLAYERS } from '../../shared/lobby/lobby';
import { strings } from './strings';
import type { TvModel } from './tvModel';

/** Everything in the lobby that changes; drawn by Phaser and mirrored into the DOM. */
export interface LobbyView {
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
  readonly tiles: readonly (string | null)[];
}

export function lobbyView({ status, lobby }: TvModel, language: Language): LobbyView {
  const t = strings[language];
  const players = lobby?.players ?? [];
  const joinUrl = lobby?.joinUrl ?? null;
  return {
    language,
    status: status === 'connected' ? '' : t[status],
    joinUrl,
    address: joinUrl === null ? '' : new URL(joinUrl).host,
    notice: lobby !== null && joinUrl === null ? t.noNetwork : '',
    codeLetters: lobby === null ? [] : [...lobby.room],
    counter: lobby === null ? '' : `${players.length} / ${MAX_PLAYERS}`,
    tiles: Array.from({ length: MAX_PLAYERS }, (_, i) => players[i]?.name ?? null),
  };
}
