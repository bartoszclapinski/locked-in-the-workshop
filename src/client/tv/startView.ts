import type { Language } from '../../shared/i18n/language';
import type { TvView } from '../../shared/lobby/views';
import { lobbyView, type LobbyView } from './lobbyView';
import { strings } from './strings';
import type { TvModel } from './tvModel';

/** The temporary screen after Start; S-04 replaces it with the room. */
export interface StartView {
  readonly scene: 'start';
  readonly language: Language;
  /** Empty when connected. */
  readonly status: string;
  readonly players: TvView['players'];
}

/** What the TV shows now; `scene` is the key of the Phaser scene that draws it. */
export type TvScreen = LobbyView | StartView;

export function tvScreen(model: TvModel, language: Language): TvScreen {
  const { status, game } = model;
  if (game === null) return lobbyView(model, language);
  return {
    scene: 'start',
    language,
    status: status === 'connected' ? '' : strings[language][status],
    players: game.players,
  };
}
