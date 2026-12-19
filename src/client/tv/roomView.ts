import type { TvPlayer, TvRoom } from '../../shared/game/tvView';
import type { Language } from '../../shared/i18n/language';
import { lobbyView, type LobbyView } from './lobbyView';
import { strings } from './strings';
import type { TvModel } from './tvModel';

/** Everything in the room that changes; drawn by Phaser and mirrored into the DOM. */
export interface RoomView {
  readonly scene: 'room';
  readonly language: Language;
  /** Empty when connected. */
  readonly status: string;
  readonly room: TvRoom;
  /** In joining order. */
  readonly players: readonly TvPlayer[];
}

/** What the TV shows now; `scene` is the key of the Phaser scene that draws it. */
export type TvScreen = LobbyView | RoomView;

export function tvScreen(model: TvModel, language: Language): TvScreen {
  const { status, game } = model;
  if (game === null) return lobbyView(model, language);
  return {
    scene: 'room',
    language,
    status: status === 'connected' ? '' : strings[language][status],
    room: game.room,
    players: game.players,
  };
}
