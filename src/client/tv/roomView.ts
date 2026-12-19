import type { TvObject, TvPlayer, TvRoom } from '../../shared/game/tvView';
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
  readonly objects: readonly TvObject[];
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
    objects: game.objects,
  };
}

/** Whether the strip, the language label and the status look the same; the tiles and the objects do not matter. */
export function sameTexts(a: RoomView, b: RoomView): boolean {
  return (
    a.language === b.language &&
    a.status === b.status &&
    a.players.length === b.players.length &&
    a.players.every(({ name, elf, connected }, i) => {
      const other = b.players[i];
      return name === other?.name && elf === other.elf && connected === other.connected;
    })
  );
}
